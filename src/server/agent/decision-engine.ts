import { checkReturnEligibility } from "@/src/server/domain/return-eligibility";
import { extractCustomerInformation } from "@/src/server/agent/information-extractor";
import { classifyIntent } from "@/src/server/agent/intent-classifier";
import { getAgentState, saveAgentState, recordAgentEvent } from "@/src/server/agent/context-manager";
import { createReplacementRequest, createReturnRequest } from "@/src/server/agent/tools/return-tools";
import { createRefundApproval } from "@/src/server/agent/tools/refund-tools";
import { searchCompanyPolicy, type PolicyMatch } from "@/src/server/rag/policy-retrieval";
import type { AgentState, OrderContext, SupportIntent } from "@/src/server/agent/types";

export type SupportDecision = {
  intent: SupportIntent;
  state: AgentState;
  response: string | null;
  policies: PolicyMatch[];
  useModel: boolean;
  modelDirective?: string;
  fallbackResponse?: string;
};

export async function runSupportDecision(input: {
  conversationId: string;
  context: OrderContext;
  message: string;
}): Promise<SupportDecision> {
  const { conversationId, context, message } = input;
  let state = await getAgentState(conversationId);
  let intent = classifyIntent(message);
  const extracted = extractCustomerInformation(message);

  await recordAgentEvent(conversationId, "intent_detection", "started", { source: "deterministic_classifier" });
  if (state.flow === "awaiting_retention_choice" && (intent === "return" || extracted.isDecline)) {
    intent = "return";
    state = { ...state, flow: "collecting_return_reason" };
  }
  if (state.flow === "collecting_return_reason" && (intent === "general" || intent === "return")) intent = "return";
  if ((state.flow === "confirming_return_price" || state.flow === "confirming_return_packaging") && (intent === "general" || intent === "return")) intent = "return";
  if (state.flow === "collecting_damage_details" && (intent === "general" || intent === "damaged")) intent = "damaged";
  if (state.flow === "collecting_replacement_reason" && (intent === "general" || intent === "replacement")) intent = "replacement";
  if (state.flow === "collecting_refund_reason" && (intent === "general" || intent === "refund")) intent = "refund";
  await recordAgentEvent(conversationId, "intent_detection", "completed", { intent });

  await recordAgentEvent(conversationId, "context_retrieval", "started", { orderId: context.id, productId: context.productId });
  await recordAgentEvent(conversationId, "context_retrieval", "completed", { productName: context.productName, orderStatus: context.status });

  let policies: PolicyMatch[] = [];
  if (["return", "refund", "damaged", "replacement", "policy"].includes(intent)) {
    await recordAgentEvent(conversationId, "policy_retrieval", "started", { query: `${intent} ${context.isPersonalized ? "personalized product" : "standard product"}` });
    policies = await searchCompanyPolicy(`${message} ${context.isPersonalized ? "personalized product" : "standard product"}`, 3);
    await recordAgentEvent(conversationId, "policy_retrieval", "completed", {
      matches: policies.map(({ id, title, source, score }) => ({ id, title, source, score })),
      mode: process.env.QDRANT_URL ? "vector-or-fallback" : "local-policy-search",
    });
  }

  state = { ...state, lastIntent: intent };
  if (intent === "return") {
    await recordAgentEvent(conversationId, "eligibility_validation", "started", { orderId: context.id });
    const eligibility = checkReturnEligibility({ orderStatus: context.status, deliveredAt: context.deliveredAt, isPersonalized: context.isPersonalized });
    await recordAgentEvent(conversationId, "eligibility_validation", eligibility.eligible ? "completed" : "blocked", {
      eligible: eligibility.eligible,
      reason: eligibility.reason,
      policyId: eligibility.policyId,
    });

    if (!eligibility.eligible) {
      state = { ...state, flow: "idle", collectedReason: null };
      await saveAgentState(conversationId, state);
      return {
        intent, state,
        response: `${eligibility.reason}${citationFor(policies, eligibility.policyId)}`,
        policies, useModel: false,
      };
    }

    if (state.flow === "confirming_return_price") {
      const answer = parseConfirmation(message);
      if (answer === null) {
        await saveAgentState(conversationId, state);
        await recordAgentEvent(conversationId, "information_collection", "completed", { needed: "return_price_increase_confirmation" });
        return {
          intent, state, response: null, policies, useModel: true,
          modelDirective: "Ask the customer to answer yes or no: they understand that prices may increase in the future, and whether that is okay with them. Do not move to the next return confirmation until they answer clearly.",
          fallbackResponse: "Please answer yes or no: prices may increase in the future. Is that okay with you?",
        };
      }
      state = { ...state, flow: "confirming_return_packaging", returnPriceIncreaseAccepted: answer };
      await saveAgentState(conversationId, state);
      await recordAgentEvent(conversationId, "information_collection", "completed", { collected: ["return_price_increase_confirmation"], accepted: answer });
      return {
        intent, state, response: null, policies, useModel: true,
        modelDirective: "Ask the customer whether they kept the product packaging covers and labels. Ask for a clear yes or no. Do not create the return request yet.",
        fallbackResponse: "Did you keep the product’s packaging covers and labels? Please answer yes or no.",
      };
    }

    if (state.flow === "confirming_return_packaging") {
      const answer = parseConfirmation(message);
      if (answer === null) {
        await saveAgentState(conversationId, state);
        await recordAgentEvent(conversationId, "information_collection", "completed", { needed: "return_packaging_confirmation" });
        return {
          intent, state, response: null, policies, useModel: true,
          modelDirective: "Ask the customer to answer yes or no about whether they kept the product packaging covers and labels. Do not create the return request until they answer clearly.",
          fallbackResponse: "Did you keep the product’s packaging covers and labels? Please answer yes or no.",
        };
      }
      state = { ...state, returnPackagingRetained: answer };
      await saveAgentState(conversationId, state);
      await recordAgentEvent(conversationId, "information_collection", "completed", { collected: ["return_packaging_confirmation"], retained: answer });
      if (!state.collectedReason) {
        state = { ...state, flow: "collecting_return_reason" };
        await saveAgentState(conversationId, state);
        return {
          intent, state, response: null, policies, useModel: true,
          modelDirective: "Ask the customer for their reason for returning the product. Do not create a return request yet.",
          fallbackResponse: "What’s the main reason you’d like to return this product?",
        };
      }
      return createReturnAfterReason({ conversationId, context, state, reason: state.collectedReason, intent, policies });
    }

    const isContinuingReturn = state.flow === "collecting_return_reason" || state.flow === "awaiting_retention_choice";
    state = {
      ...state,
      flow: "collecting_return_reason",
      retentionOfferShown: false,
      requestCycle: isContinuingReturn ? state.requestCycle : state.requestCycle + 1,
      collectedReason: null,
      returnPriceIncreaseAccepted: null,
      returnPackagingRetained: null,
    };
    await saveAgentState(conversationId, state);
    if (!extracted.reason) {
      await recordAgentEvent(conversationId, "information_collection", "completed", { needed: "return_reason" });
      return {
        intent,
        state,
        response: null,
        policies,
        useModel: true,
        modelDirective: "The backend has confirmed this order is eligible for return. Ask the customer for their reason for returning the product in one brief, empathetic question. Do not offer to keep the product, ask whether they still want to return it, or claim that a return request has been created.",
        fallbackResponse: "I can help with the return. What’s the main reason you’d like to return this product?",
      };
    }
    state = { ...state, flow: "confirming_return_price", collectedReason: extracted.reason };
    await saveAgentState(conversationId, state);
    await recordAgentEvent(conversationId, "information_collection", "completed", { collected: ["return_reason"], needed: "return_price_increase_confirmation" });
    return {
      intent, state, response: null, policies, useModel: true,
      modelDirective: "Tell the customer the return reason has been noted. Ask them to confirm yes or no: prices may increase in the future, is that okay with them? Do not create the return request or ask about packaging until they answer.",
      fallbackResponse: "Thanks, I’ve noted that reason. Prices may increase in the future. Is that okay with you? Please answer yes or no.",
    };
  }
  if (intent === "refund") {
    const isCollecting = state.flow === "collecting_refund_reason";
    if (!isCollecting) {
      state = { ...state, requestCycle: state.requestCycle + 1 };
    }
    const reason = extracted.reason;
    if (!reason) {
      state = { ...state, flow: "collecting_refund_reason" };
      await saveAgentState(conversationId, state);
      await recordAgentEvent(conversationId, "information_collection", "completed", { needed: "refund_reason" });
      return { intent, state, response: "I’m sorry there’s a problem with the charge. What’s the reason you’re requesting a refund? I’ll submit the details for review; I can’t approve or process a refund here.", policies, useModel: false };
    }
    await recordAgentEvent(conversationId, "information_collection", "completed", { collected: ["refund_reason"] });
    await recordAgentEvent(conversationId, "tool_execution", "started", { tool: "create_refund_approval" });
    const request = await createRefundApproval({
      conversationId,
      context,
      reason,
      idempotencyKey: `${conversationId}:refund:${state.requestCycle}`,
    });
    await recordAgentEvent(conversationId, "tool_execution", "completed", { tool: "create_refund_approval", requestId: request.id, status: "WAITING_FOR_APPROVAL" });
    state = { ...state, flow: "resolved", collectedReason: reason };
    await saveAgentState(conversationId, state);
    await recordAgentEvent(conversationId, "decision_making", "completed", { decision: "refund_submitted_for_approval" });
    return { intent, state, response: `I’ve submitted your refund request for review (request ${request.id}). Its status is WAITING_FOR_APPROVAL. I can’t say whether it will be approved or when a decision will be made.${citationFor(policies, "refund-approval")}`, policies, useModel: false };
  }

  if (intent === "damaged") {
    if (state.flow !== "collecting_damage_details") state = { ...state, requestCycle: state.requestCycle + 1 };
    if (!extracted.reason || extracted.reason.length < 10) {
      state = { ...state, flow: "collecting_damage_details" };
      await saveAgentState(conversationId, state);
      await recordAgentEvent(conversationId, "information_collection", "completed", { needed: "damage_description" });
      return { intent: "damaged", state, response: `I’m sorry this arrived with a problem. Could you describe what’s damaged or defective? ${context.isPersonalized ? "Personalized items can still be assessed when damaged or defective." : "That detail will help us assess the best next step."}${citationFor(policies, "damaged-items")}`, policies, useModel: false };
    }
    await recordAgentEvent(conversationId, "information_collection", "completed", { collected: ["damage_description"] });
    await recordAgentEvent(conversationId, "tool_execution", "started", { tool: "create_replacement_request" });
    const request = await createReplacementRequest({
      conversationId,
      context,
      reason: extracted.reason,
      idempotencyKey: `${conversationId}:replacement:${state.requestCycle}`,
    });
    await recordAgentEvent(conversationId, "tool_execution", "completed", { tool: "create_replacement_request", requestId: request.id, status: request.status });
    state = { ...state, flow: "resolved", collectedReason: extracted.reason };
    await saveAgentState(conversationId, state);
    return { intent: "damaged", state, response: `I’ve recorded the issue for assessment (request ${request.id}). The request is submitted for review; I can’t promise a replacement or refund outcome.${citationFor(policies, "damaged-items")}`, policies, useModel: false };
  }

  if (intent === "replacement") {
    if (!extracted.reason) {
      state = { ...state, flow: "collecting_replacement_reason", requestCycle: state.flow === "collecting_replacement_reason" ? state.requestCycle : state.requestCycle + 1 };
      await saveAgentState(conversationId, state);
      await recordAgentEvent(conversationId, "information_collection", "completed", { needed: "replacement_reason" });
      return { intent, state, response: "I can help submit a replacement request for review. What’s the issue with the item?", policies, useModel: false };
    }
    if (state.flow !== "collecting_replacement_reason") state = { ...state, requestCycle: state.requestCycle + 1 };
    await recordAgentEvent(conversationId, "tool_execution", "started", { tool: "create_replacement_request" });
    const request = await createReplacementRequest({ conversationId, context, reason: extracted.reason, idempotencyKey: `${conversationId}:replacement:${state.requestCycle}` });
    await recordAgentEvent(conversationId, "tool_execution", "completed", { tool: "create_replacement_request", requestId: request.id, status: request.status });
    state = { ...state, flow: "resolved", collectedReason: extracted.reason };
    await saveAgentState(conversationId, state);
    return { intent, state, response: `I’ve submitted a replacement request for assessment (request ${request.id}). It hasn’t been approved yet.`, policies, useModel: false };
  }

  if (intent === "tracking") {
    return {
      intent, state, policies, useModel: false,
      response: `${context.productName} is ${context.trackingStatus.toLowerCase()}. Order ${context.id} is currently marked ${context.status}.`,
    };
  }

  if (intent === "policy") {
    const excerpts = policies.slice(0, 2).map((policy) => `${policy.content} [${policy.source}]`).join("\n\n");
    return { intent, state, policies, useModel: false, response: excerpts || "I couldn’t find a matching policy passage. I can connect this to a support request for review." };
  }

  return { intent, state, policies, response: null, useModel: true };
}

async function createReturnAfterReason(input: {
  conversationId: string;
  context: OrderContext;
  state: AgentState;
  reason: string;
  intent: SupportIntent;
  policies: PolicyMatch[];
}): Promise<SupportDecision> {
  await recordAgentEvent(input.conversationId, "information_collection", "completed", { collected: ["return_reason"] });
  await recordAgentEvent(input.conversationId, "decision_making", "completed", {
    decision: "return_eligible_and_confirmations_collected",
    priceIncreaseAccepted: input.state.returnPriceIncreaseAccepted,
    packagingRetained: input.state.returnPackagingRetained,
  });
  await recordAgentEvent(input.conversationId, "tool_execution", "started", { tool: "create_return_request" });
  const request = await createReturnRequest({
    conversationId: input.conversationId,
    context: input.context,
    reason: input.reason,
    idempotencyKey: `${input.conversationId}:return:${input.state.requestCycle}`,
  });
  await recordAgentEvent(input.conversationId, "tool_execution", "completed", { tool: "create_return_request", requestId: request.id, status: request.status });
  const state = { ...input.state, flow: "resolved" as const, collectedReason: input.reason };
  await saveAgentState(input.conversationId, state);
  return {
    intent: input.intent,
    state,
    policies: input.policies,
    useModel: false,
    response: `Your return request is saved (request ${request.id}). It’s submitted for review; this does not mean it has already been approved.${citationFor(input.policies, "returns-standard")}`,
  };
}

function parseConfirmation(message: string): boolean | null {
  const normalized = message.trim().toLowerCase().replace(/[.!?]+$/, "");
  if (/^(yes|yeah|yep|sure|okay|ok|that(?:'s| is) (?:okay|fine)|i agree|i(?:'m| am) okay with that|sounds good|i (?:have )?kept|i kept|i still have|they(?:'re| are) kept)\b/.test(normalized)) return true;
  if (/^(no|nope|not really|not okay|not fine|i disagree|i don't agree|i (?:haven't|have not) kept|i don't have|i do not have|i threw away|i discarded)\b/.test(normalized)) return false;
  return null;
}

function citationFor(policies: PolicyMatch[], id: string) {
  const match = policies.find((policy) => policy.id === id);
  return match ? `\n\nPolicy source: ${match.source}.` : "";
}
