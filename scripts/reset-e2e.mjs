import { createClient } from "@libsql/client";

const client = createClient({ url: "file:e2e.db" });

try {
  await client.batch([
    { sql: "DELETE FROM human_approvals" },
    { sql: "DELETE FROM support_requests" },
    { sql: "DELETE FROM agent_events" },
    { sql: "DELETE FROM messages" },
    { sql: "DELETE FROM agent_states" },
    { sql: "DELETE FROM conversations" },
    { sql: "DELETE FROM rate_limits" },
  ], "write");
} finally {
  client.close();
}
