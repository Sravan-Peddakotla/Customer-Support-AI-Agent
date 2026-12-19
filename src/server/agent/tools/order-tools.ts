import { getConversationMessages, getOrderContext } from "@/src/server/agent/context-manager";
import { checkReturnEligibility } from "@/src/server/domain/return-eligibility";
import { searchCompanyPolicy } from "@/src/server/rag/policy-retrieval";

export async function getOrderDetails(orderId: string, customerId: string, productId?: string) {
  return getOrderContext(orderId, customerId, productId);
}

export async function checkOrderReturnEligibility(orderId: string, customerId: string, productId: string) {
  const order = await getOrderContext(orderId, customerId, productId);
  if (!order) return { eligible: false, reason: "Order not found for this customer." };
  return checkReturnEligibility({
    orderStatus: order.status,
    deliveredAt: order.deliveredAt,
    isPersonalized: order.isPersonalized,
  });
}

export async function searchPolicyTool(query: string) {
  return searchCompanyPolicy(query);
}

export async function getConversationHistoryTool(conversationId: string) {
  return getConversationMessages(conversationId, 12);
}
