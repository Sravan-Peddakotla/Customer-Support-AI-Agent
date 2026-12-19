import { createClient } from "@libsql/client";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.DATABASE_URL ?? "file:local.db";
if (!url.startsWith("file:")) {
  throw new Error("Refusing to reset a remote database. Set DATABASE_URL to the local SQLite file first.");
}

const client = createClient({ url });

try {
  await client.batch(
    [
      { sql: "DELETE FROM human_approvals" },
      { sql: "DELETE FROM support_requests" },
      { sql: "DELETE FROM agent_events" },
      { sql: "DELETE FROM messages" },
      { sql: "DELETE FROM agent_states" },
      { sql: "DELETE FROM conversations" },
      { sql: "DELETE FROM rate_limits" },
    ],
    "write",
  );
  console.log("Cleared conversations, messages, agent states, workflow events, support requests, approvals, and rate limits.");
} finally {
  client.close();
}
