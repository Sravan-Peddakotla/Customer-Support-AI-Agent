import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getOrCreateConversation, getOrderContext } from "../../src/server/agent/context-manager";
import { createReturnRequest } from "../../src/server/agent/tools/return-tools";

describe("support request idempotency", () => {
  it("returns the existing persisted request for a repeated idempotency key", async () => {
    const context = await getOrderContext("ORD-20481", "customer-demo");
    expect(context).not.toBeNull();
    if (!context) throw new Error("Seed order missing; run npm run db:setup first.");
    const thread = await getOrCreateConversation(context.id, context.productId, "customer-demo");
    expect(thread).not.toBeNull();
    if (!thread) throw new Error("Could not create the test conversation.");

    const idempotencyKey = `vitest:${randomUUID()}`;
    const request = {
      conversationId: thread.conversation.id,
      context,
      reason: "Vitest idempotency check",
      idempotencyKey,
    };
    const first = await createReturnRequest(request);
    const second = await createReturnRequest(request);
    expect(first.id).toBe(second.id);
    expect(second.status).toBe("SUBMITTED");
  });
});
