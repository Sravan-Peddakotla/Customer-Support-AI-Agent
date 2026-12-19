import type { OrderStatus } from "@/src/server/db/schema";

export type SupportIntent =
  | "return"
  | "refund"
  | "damaged"
  | "replacement"
  | "tracking"
  | "policy"
  | "general";

export type AgentFlow =
  | "idle"
  | "awaiting_retention_choice"
  | "collecting_return_reason"
  | "confirming_return_price"
  | "confirming_return_packaging"
  | "collecting_damage_details"
  | "collecting_replacement_reason"
  | "collecting_refund_reason"
  | "resolved";

export type AgentState = {
  flow: AgentFlow;
  retentionOfferShown: boolean;
  requestCycle: number;
  lastIntent: SupportIntent | null;
  collectedReason: string | null;
  returnPriceIncreaseAccepted: boolean | null;
  returnPackagingRetained: boolean | null;
};

export type OrderContext = {
  id: string;
  customerId: string;
  status: OrderStatus;
  orderedAt: string;
  deliveredAt: string | null;
  trackingStatus: string;
  productId: string;
  productName: string;
  category: string;
  priceCents: number;
  isPersonalized: boolean;
};

export const initialAgentState: AgentState = {
  flow: "idle",
  retentionOfferShown: false,
  requestCycle: 0,
  lastIntent: null,
  collectedReason: null,
  returnPriceIncreaseAccepted: null,
  returnPackagingRetained: null,
};
