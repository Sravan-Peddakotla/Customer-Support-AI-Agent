import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { addConversationMessage, getConversationMessages, getOrderContext, recordAgentEvent } from "@/src/server/agent/context-manager";
import { runSupportDecision } from "@/src/server/agent/decision-engine";
import type { SupportDecision } from "@/src/server/agent/decision-engine";
import { createSupportTextStream } from "@/src/server/agent/customer-support-agent";
import { getModelProviderStatus } from "@/src/server/agent/model-provider";
import { db, initializeVercelEphemeralDatabase } from "@/src/server/db";
import { conversations } from "@/src/server/db/schema";
import { allowRequest } from "@/src/server/rate-limit";
import { DEMO_CUSTOMER } from "@/src/server/demo-customer";

const messageSchema = z.object({ message: z.string().trim().min(1).max(1500) });

export const maxDuration = 60;

export async function POST(request: Request, { params }: RouteContext<"/api/conversations/[conversationId]/messages">) {
  await initializeVercelEphemeralDatabase();
  const { conversationId } = await params;
  const parsed = messageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter a message of 1 to 1,500 characters." }, { status: 400 });
  const [thread] = await db.select().from(conversations).where(and(
    eq(conversations.id, conversationId),
    eq(conversations.customerId, DEMO_CUSTOMER.id),
  )).limit(1);
  if (!thread) return Response.json({ error: "Conversation not found." }, { status: 404 });
  if (!await allowRequest(`chat:${DEMO_CUSTOMER.id}`, 20)) {
    return Response.json({ error: "You’ve sent several messages recently. Please wait a minute and try again." }, { status: 429 });
  }

  const context = await getOrderContext(thread.orderId, DEMO_CUSTOMER.id, thread.productId);
  if (!context) return Response.json({ error: "Order not found for this customer." }, { status: 404 });

  await addConversationMessage(conversationId, "customer", parsed.data.message);
  let responseText: string | null = null;
  let decision: SupportDecision | undefined;
  try {
    decision = await runSupportDecision({ conversationId, context, message: parsed.data.message });
    responseText = decision.response;
  } catch (error) {
    console.error("Support decision failed", error);
    await recordAgentEvent(conversationId, "decision_making", "failed", { reason: "backend_workflow_error" }).catch(() => undefined);
    responseText = "I’m sorry, but I couldn’t safely complete that request just now. Your message is saved in this conversation. Please try again in a moment.";
  }

  await recordAgentEvent(conversationId, "response_generation", "started", { provider: responseText ? "deterministic" : getModelProviderStatus() });
  const recentMessages = await getConversationMessages(conversationId, 12);
  const modelStream = responseText ? null : createSupportTextStream({
    conversationId,
    context,
    customerMessage: parsed.data.message,
    recentMessages,
    policyContext: (decision?.policies ?? []).map((policy) => `${policy.content} [${policy.source}]`).join("\n\n"),
    workflowInstruction: decision?.modelDirective,
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let finalResponse = "";
      let hadGenerationError = false;
      try {
        if (responseText) {
          for (const chunk of splitForStreaming(responseText)) {
            finalResponse += chunk;
            controller.enqueue(encoder.encode(chunk));
          }
        } else if (modelStream) {
          for await (const chunk of modelStream.textStream) {
            finalResponse += chunk;
            controller.enqueue(encoder.encode(chunk));
          }
          if (!finalResponse.trim()) throw new Error("The language model returned an empty answer.");
        } else {
          finalResponse = decision?.fallbackResponse ?? fallbackResponse(parsed.data.message, context);
          for (const chunk of splitForStreaming(finalResponse)) {
            controller.enqueue(encoder.encode(chunk));
          }
        }
      } catch (error) {
        hadGenerationError = true;
        console.error("Support response generation failed", error);
        const fallback = decision?.fallbackResponse ?? "I’m sorry, I’m having trouble replying just now. Your message is saved, and you can try again shortly.";
        finalResponse = finalResponse ? `${finalResponse}\n\n${fallback}` : fallback;
        try { controller.enqueue(encoder.encode(fallback)); } catch { /* client disconnected */ }
      }

      try {
        if (finalResponse) await addConversationMessage(conversationId, "assistant", finalResponse);
        await recordAgentEvent(conversationId, "response_generation", hadGenerationError ? "failed" : "completed", { characters: finalResponse.length });
      } catch (error) {
        console.error("Could not persist generated response", error);
      } finally {
        try { controller.close(); } catch { /* client disconnected */ }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function splitForStreaming(text: string) {
  return text.match(/.{1,24}(?:\s|$)|.{1,24}/g) ?? [text];
}

function fallbackResponse(message: string, context: { productName: string; trackingStatus: string }) {
  return `I’m here to help with your ${context.productName}. I’ve saved your message. For order updates, the latest tracking says: ${context.trackingStatus}. What would you like help with?`;
}
