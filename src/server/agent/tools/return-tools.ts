import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/src/server/db";
import { supportRequests } from "@/src/server/db/schema";
import type { OrderContext } from "@/src/server/agent/types";
import { checkReturnEligibility } from "@/src/server/domain/return-eligibility";

type RequestKind = "RETURN" | "REPLACEMENT" | "REFUND";

export async function createSupportRequest(input: {
  conversationId: string;
  context: OrderContext;
  kind: RequestKind;
  reason: string;
  idempotencyKey: string;
}) {
  const now = new Date().toISOString();
  const requestId = randomUUID();
  const approvalId = randomUUID();
  const statements = [
    {
      sql: "INSERT OR IGNORE INTO support_requests (id, idempotency_key, conversation_id, customer_id, order_id, product_id, type, status, reason, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      args: [
        requestId,
        input.idempotencyKey,
        input.conversationId,
        input.context.customerId,
        input.context.id,
        input.context.productId,
        input.kind,
        input.kind === "REFUND" ? "WAITING_FOR_APPROVAL" : "SUBMITTED",
        input.reason,
        now,
        now,
      ],
    },
  ];

  if (input.kind === "REFUND") {
    statements.push({
      sql: "INSERT OR IGNORE INTO human_approvals (id, support_request_id, status, request_data, created_at) SELECT ?, id, 'WAITING_FOR_APPROVAL', ?, ? FROM support_requests WHERE idempotency_key = ?",
      args: [approvalId, JSON.stringify({ orderId: input.context.id, productId: input.context.productId, reason: input.reason }), now, input.idempotencyKey],
    });
  }

  await db.$client.batch(statements, "write");
  const [stored] = await db.select({ id: supportRequests.id, status: supportRequests.status, type: supportRequests.type })
    .from(supportRequests)
    .where(eq(supportRequests.idempotencyKey, input.idempotencyKey))
    .limit(1);
  if (!stored) throw new Error("Support request was not persisted.");
  return stored;
}

export async function createReturnRequest(input: Omit<Parameters<typeof createSupportRequest>[0], "kind">) {
  const eligibility = checkReturnEligibility({
    orderStatus: input.context.status,
    deliveredAt: input.context.deliveredAt,
    isPersonalized: input.context.isPersonalized,
  });
  if (!eligibility.eligible) throw new Error(`Return request blocked: ${eligibility.reason}`);
  return createSupportRequest({ ...input, kind: "RETURN" });
}

export async function createReplacementRequest(input: Omit<Parameters<typeof createSupportRequest>[0], "kind">) {
  return createSupportRequest({ ...input, kind: "REPLACEMENT" });
}
