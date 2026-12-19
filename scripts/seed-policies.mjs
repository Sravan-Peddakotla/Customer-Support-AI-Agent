import { createClient } from "@libsql/client";
import nextEnv from "@next/env";
import { seedPolicyDocuments } from "../src/server/db/seed-data.mjs";

nextEnv.loadEnvConfig(process.cwd());

const url =
  process.env.DATABASE_URL ??
  process.env.TURSO_DATABASE_URL ??
  (process.env.NODE_ENV === "production" ? undefined : "file:local.db");

if (!url) {
  throw new Error("Set DATABASE_URL before seeding policy documents.");
}

const client = createClient({
  url,
  authToken: process.env.DATABASE_AUTH_TOKEN ?? process.env.TURSO_AUTH_TOKEN,
});

try {
  const policyCount = await seedPolicyDocuments(client);
  console.log(`Seeded ${policyCount} company policy documents.`);
} finally {
  client.close();
}
