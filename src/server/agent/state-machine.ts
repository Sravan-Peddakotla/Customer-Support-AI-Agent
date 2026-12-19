import { extractCustomerInformation } from "@/src/server/agent/information-extractor";
import type { AgentState } from "@/src/server/agent/types";

export type RetentionOutcome = "accept" | "decline" | "waiting";

export function resolveRetentionChoice(state: AgentState, message: string): {
  outcome: RetentionOutcome;
  state: AgentState;
  reason: string | null;
} {
  if (state.flow !== "awaiting_retention_choice" || !state.retentionOfferShown) {
    return { outcome: "waiting", state, reason: null };
  }
  const information = extractCustomerInformation(message);
  if (information.isAcceptance) {
    return { outcome: "accept", state: { ...state, flow: "resolved", collectedReason: null }, reason: null };
  }
  if (information.isDecline) {
    return {
      outcome: "decline",
      state: { ...state, flow: information.reason ? "resolved" : "collecting_return_reason", collectedReason: information.reason },
      reason: information.reason,
    };
  }
  return { outcome: "waiting", state, reason: null };
}
