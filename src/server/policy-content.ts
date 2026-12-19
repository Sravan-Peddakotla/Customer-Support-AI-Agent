export const policySeed = [
  {
    id: "returns-standard",
    title: "Standard returns",
    source: "Customer Returns Policy · section 1",
    content: "Normal, non-personalized products may be returned within 7 calendar days after delivery. The order must be in Delivered status and the return must be requested within that 7-day window. After 7 days, change-of-mind returns are not accepted. Orders that are already Returned or Refunded cannot start a second return.",
  },
  {
    id: "returns-personalized",
    title: "Personalized product returns",
    source: "Customer Returns Policy · section 2",
    content: "Personalized or customized products, including personalized underwear and customized perfume bottles, are not eligible for change-of-mind returns. If a personalized product arrived damaged or defective, collect a description and offer a support assessment. Do not deny support for a damaged or defective item based only on personalization.",
  },
  {
    id: "refund-approval",
    title: "Refund review and approval",
    source: "Refunds and adjustments Policy · section 3",
    content: "A support agent may collect the reason and relevant order details and submit a refund request for human review. The agent must never issue, approve, or claim to have processed a refund. After successful persistence, tell the customer that the request is waiting for approval. Do not promise an outcome or timeline.",
  },
  {
    id: "damaged-items",
    title: "Damaged or defective items",
    source: "Product care and issues Policy · section 4",
    content: "When a customer reports a damaged or defective item, apologize, collect a clear description of the issue, and create a support or replacement request for assessment. Personalized items can be assessed when damaged or defective. Do not claim that a replacement or refund has already been approved.",
  },
] as const;
