import { and, eq } from "drizzle-orm";
import { listAgentEvents } from "@/src/server/agent/context-manager";
import { db, initializeVercelEphemeralDatabase } from "@/src/server/db";
import { conversations } from "@/src/server/db/schema";
import { DEMO_CUSTOMER } from "@/src/server/demo-customer";

export async function GET(_request: Request, { params }: RouteContext<"/api/conversations/[conversationId]/events">) {
  await initializeVercelEphemeralDatabase();
  const { conversationId } = await params;
  const [thread] = await db.select({ id: conversations.id }).from(conversations).where(and(
    eq(conversations.id, conversationId),
    eq(conversations.customerId, DEMO_CUSTOMER.id),
  )).limit(1);
  if (!thread) return Response.json({ error: "Conversation not found." }, { status: 404 });

  const events = await listAgentEvents(conversationId);
  return Response.json(events.map((event) => ({
    id: event.id,
    step: event.step,
    status: event.status,
    metadata: safeJson(event.metadataJson),
    createdAt: event.createdAt,
  })), { headers: { "Cache-Control": "no-store" } });
}

function safeJson(value: string) {
  try { return JSON.parse(value) as Record<string, unknown>; } catch { return {}; }
}
