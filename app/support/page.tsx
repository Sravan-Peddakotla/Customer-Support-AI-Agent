import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getConversationMessages, getOrCreateConversation, listAgentEvents } from "@/src/server/agent/context-manager";
import { initializeVercelEphemeralDatabase } from "@/src/server/db";
import SupportWorkspace from "@/app/support-workspace";
import { DEMO_CUSTOMER } from "@/src/server/demo-customer";

export default function SupportPage(props: PageProps<"/support">) {
  return <Suspense fallback={<div className="min-h-screen bg-[#f5f7f5] p-10 text-sm text-[#87948b]">Loading your conversation…</div>}><SupportPageContent {...props} /></Suspense>;
}

async function SupportPageContent({ searchParams }: PageProps<"/support">) {
  await connection();
  await initializeVercelEphemeralDatabase();
  const params = await searchParams;
  const orderId = typeof params.orderId === "string" ? params.orderId : undefined;
  const productId = typeof params.productId === "string" ? params.productId : undefined;
  if (!orderId || !productId) notFound();

  const startReturn = params.start === "return";
  const thread = await getOrCreateConversation(orderId, productId, DEMO_CUSTOMER.id);
  if (!thread) notFound();
  const [history, workflowEvents] = await Promise.all([
    getConversationMessages(thread.conversation.id),
    listAgentEvents(thread.conversation.id),
  ]);

  return (
    <SupportWorkspace
      conversationId={thread.conversation.id}
      customerName={DEMO_CUSTOMER.name}
      context={thread.context}
      history={history.map((message) => ({ id: message.id, role: message.role, content: message.content, createdAt: message.createdAt }))}
      initialEvents={workflowEvents.map((event) => ({
        id: event.id,
        step: event.step,
        status: event.status,
        metadata: safeJson(event.metadataJson),
        createdAt: event.createdAt,
      }))}
      startReturn={startReturn}
    />
  );
}

function safeJson(value: string) {
  try { return JSON.parse(value) as Record<string, unknown>; } catch { return {}; }
}
