import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/src/server/db";
import { agentEvents, agentStates, conversations, messages, orderItems, orders, products } from "@/src/server/db/schema";
import { initialAgentState, type AgentState, type OrderContext } from "@/src/server/agent/types";

export async function getOrCreateConversation(orderId: string, productId: string, customerId: string) {
  const context = await getOrderContext(orderId, customerId, productId);
  if (!context) return null;
  const now = new Date().toISOString();
  await db.insert(conversations).values({
    id: randomUUID(),
    customerId,
    orderId,
    productId,
    createdAt: now,
    updatedAt: now,
  }).onConflictDoNothing();
  const [conversation] = await db.select().from(conversations).where(and(
    eq(conversations.customerId, customerId),
    eq(conversations.orderId, orderId),
    eq(conversations.productId, productId),
  )).limit(1);
  if (!conversation) return null;

  await db.insert(agentStates).values({
    conversationId: conversation.id,
    stateJson: JSON.stringify(initialAgentState),
    summary: "",
    updatedAt: now,
  }).onConflictDoNothing();
  return { conversation, context };
}

export async function getOrderContext(orderId: string, customerId: string, productId?: string): Promise<OrderContext | null> {
  const conditions = [eq(orders.id, orderId), eq(orders.customerId, customerId)];
  if (productId) conditions.push(eq(products.id, productId));
  const [row] = await db.select({
    id: orders.id,
    customerId: orders.customerId,
    status: orders.status,
    orderedAt: orders.orderedAt,
    deliveredAt: orders.deliveredAt,
    trackingStatus: orders.trackingStatus,
    productId: products.id,
    productName: products.name,
    category: products.category,
    priceCents: orderItems.unitPriceCents,
    isPersonalized: products.isPersonalized,
  }).from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(and(...conditions))
    .limit(1);
  return row ?? null;
}

export async function getConversationMessages(conversationId: string, limit = 40) {
  const rows = await db.select().from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.createdAt))
    .limit(limit);
  return rows.reverse();
}

export async function getAgentState(conversationId: string): Promise<AgentState> {
  const [row] = await db.select().from(agentStates)
    .where(eq(agentStates.conversationId, conversationId))
    .limit(1);
  if (!row) return { ...initialAgentState };
  try {
    return { ...initialAgentState, ...(JSON.parse(row.stateJson) as Partial<AgentState>) };
  } catch {
    return { ...initialAgentState };
  }
}

export async function saveAgentState(conversationId: string, state: AgentState, summary?: string) {
  const now = new Date().toISOString();
  await db.insert(agentStates).values({
    conversationId,
    stateJson: JSON.stringify(state),
    summary: summary ?? "",
    updatedAt: now,
  }).onConflictDoUpdate({
    target: agentStates.conversationId,
    set: {
      stateJson: JSON.stringify(state),
      ...(summary === undefined ? {} : { summary }),
      updatedAt: now,
      version: sql`${agentStates.version} + 1`,
    },
  });
}

export async function addConversationMessage(conversationId: string, role: "customer" | "assistant", content: string) {
  const now = new Date().toISOString();
  const [message] = await db.insert(messages).values({
    id: randomUUID(), conversationId, role, content, createdAt: now,
  }).returning();
  await db.update(conversations).set({ updatedAt: now }).where(eq(conversations.id, conversationId));
  return message;
}

export async function recordAgentEvent(
  conversationId: string,
  step: string,
  status: "started" | "completed" | "blocked" | "failed",
  metadata: Record<string, unknown> = {},
) {
  const [event] = await db.insert(agentEvents).values({
    id: randomUUID(),
    conversationId,
    step,
    status,
    metadataJson: JSON.stringify(metadata),
    createdAt: new Date().toISOString(),
  }).returning();
  return event;
}

export async function listAgentEvents(conversationId: string, limit = 50) {
  return db.select().from(agentEvents)
    .where(eq(agentEvents.conversationId, conversationId))
    .orderBy(asc(agentEvents.createdAt))
    .limit(limit);
}
