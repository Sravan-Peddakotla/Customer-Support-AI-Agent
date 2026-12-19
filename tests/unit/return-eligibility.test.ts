import { describe, expect, it } from "vitest";
import { checkReturnEligibility } from "../../src/server/domain/return-eligibility";
import { extractCustomerInformation } from "../../src/server/agent/information-extractor";

const now = new Date("2026-12-19T12:00:00.000Z");
const deliveredDaysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

describe("return eligibility", () => {
  it("allows a normal delivered item from 3 days ago", () => {
    expect(checkReturnEligibility({ orderStatus: "Delivered", deliveredAt: deliveredDaysAgo(3), isPersonalized: false }, now).eligible).toBe(true);
  });

  it("denies a normal item delivered 10 days ago", () => {
    const result = checkReturnEligibility({ orderStatus: "Delivered", deliveredAt: deliveredDaysAgo(10), isPersonalized: false }, now);
    expect(result.eligible).toBe(false);
    expect(result.code).toBe("OUTSIDE_WINDOW");
  });

  it("denies change-of-mind returns for personalized products", () => {
    const result = checkReturnEligibility({ orderStatus: "Delivered", deliveredAt: deliveredDaysAgo(2), isPersonalized: true }, now);
    expect(result.eligible).toBe(false);
    expect(result.code).toBe("PERSONALIZED");
  });

  it("requires delivered status and a confirmed delivery time", () => {
    expect(checkReturnEligibility({ orderStatus: "Delayed", deliveredAt: null, isPersonalized: false }, now).code).toBe("NOT_DELIVERED");
  });
});

describe("information extraction", () => {
  it("does not mistake a direct return request for the return reason", () => {
    expect(extractCustomerInformation("I want to return it").reason).toBeNull();
    expect(extractCustomerInformation("I’d like to return this product.").reason).toBeNull();
  });

  it("does not mistake a short refund command for a refund reason", () => {
    expect(extractCustomerInformation("I need a refund").reason).toBeNull();
  });

  it("collects a concrete reason from the customer message", () => {
    expect(extractCustomerInformation("The charge was duplicated on my card").reason).toContain("charge");
  });
});
