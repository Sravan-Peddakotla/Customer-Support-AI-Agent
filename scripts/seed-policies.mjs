import { createClient } from "@libsql/client";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.DATABASE_URL ?? process.env.TURSO_DATABASE_URL ?? (process.env.NODE_ENV === "production" ? undefined : "file:local.db");
if (!url) throw new Error("Set DATABASE_URL before seeding policy documents.");

const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN ?? process.env.TURSO_AUTH_TOKEN });
const now = new Date().toISOString();
const policies = [
  ["returns-standard", "Standard returns", "Customer Returns Policy · section 1", "Normal, non-personalized products may be returned within 7 calendar days after delivery. The order must be delivered and the request must be within the 7-day window. After 7 days, change-of-mind returns are not accepted. Already returned or refunded orders cannot start a second return."],
  ["returns-personalized", "Personalized product returns", "Customer Returns Policy · section 2", "Personalized or customized products, including personalized underwear and customized perfume bottles, are not eligible for change-of-mind returns. If a personalized product arrived damaged or defective, collect a description and offer a support assessment. Do not deny support based only on personalization."],
  ["refund-approval", "Refund review and approval", "Refunds and adjustments Policy · section 3", "A support agent may collect the reason and order details and submit a refund request for human review. The agent must never issue, approve, or claim to process a refund. After successful persistence, tell the customer the request is waiting for approval. Do not promise an outcome or timeline."],
  ["damaged-items", "Damaged or defective items", "Product care and issues Policy · section 4", "When a customer reports a damaged or defective item, apologize, collect a clear description, and create a support or replacement request for assessment. Personalized items can be assessed when damaged or defective. Do not claim a replacement or refund has been approved."],
];

try {
  await client.batch(policies.map(([id, title, source, content]) => ({
    sql: "INSERT INTO policy_documents (id, title, source, version, content, effective_at, enabled, created_at) VALUES (?, ?, ?, '1.0', ?, '2026-01-01T00:00:00.000Z', 1, ?) ON CONFLICT(id) DO UPDATE SET title = excluded.title, source = excluded.source, content = excluded.content, enabled = 1",
    args: [id, title, source, content, now],
  })), "write");
  console.log(`Seeded ${policies.length} company policy documents.`);
} finally {
  client.close();
}
