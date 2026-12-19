import type { OrderStatus } from "@/src/server/db/schema";

export type ReturnEligibilityInput = {
  orderStatus: OrderStatus;
  deliveredAt: string | null;
  isPersonalized: boolean;
};

export type ReturnEligibilityResult = {
  eligible: boolean;
  code: "ELIGIBLE" | "NOT_DELIVERED" | "OUTSIDE_WINDOW" | "PERSONALIZED" | "ALREADY_CLOSED";
  reason: string;
  policyId: string;
};

const RETURN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function checkReturnEligibility(
  input: ReturnEligibilityInput,
  now = new Date(),
): ReturnEligibilityResult {
  if (input.orderStatus === "Returned" || input.orderStatus === "Refunded") {
    return {
      eligible: false,
      code: "ALREADY_CLOSED",
      reason: "This order has already been closed as returned or refunded.",
      policyId: "returns-standard",
    };
  }

  if (input.orderStatus !== "Delivered" || !input.deliveredAt) {
    return {
      eligible: false,
      code: "NOT_DELIVERED",
      reason: "Returns can be started after the order is delivered.",
      policyId: "returns-standard",
    };
  }

  if (input.isPersonalized) {
    return {
      eligible: false,
      code: "PERSONALIZED",
      reason: "Personalized products are not eligible for change-of-mind returns. If it arrived damaged or defective, we can still help.",
      policyId: "returns-personalized",
    };
  }

  const deliveredAt = new Date(input.deliveredAt);
  if (Number.isNaN(deliveredAt.getTime())) {
    return {
      eligible: false,
      code: "NOT_DELIVERED",
      reason: "We could not confirm the delivery date, so a return cannot be started yet.",
      policyId: "returns-standard",
    };
  }

  const age = now.getTime() - deliveredAt.getTime();
  if (age < 0) {
    return {
      eligible: false,
      code: "NOT_DELIVERED",
      reason: "Returns can be started after the order is delivered.",
      policyId: "returns-standard",
    };
  }

  if (age > RETURN_WINDOW_MS) {
    return {
      eligible: false,
      code: "OUTSIDE_WINDOW",
      reason: "The 7-day return window has passed for this order.",
      policyId: "returns-standard",
    };
  }

  return {
    eligible: true,
    code: "ELIGIBLE",
    reason: "This delivered item is within the 7-day return window.",
    policyId: "returns-standard",
  };
}
