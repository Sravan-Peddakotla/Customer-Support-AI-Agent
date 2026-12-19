import { createSupportRequest } from "@/src/server/agent/tools/return-tools";
import type { OrderContext } from "@/src/server/agent/types";

export async function createRefundApproval(input: {
  conversationId: string;
  context: OrderContext;
  reason: string;
  idempotencyKey: string;
}) {
  return createSupportRequest({ ...input, kind: "REFUND" });
}
