import "server-only";

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

const databaseUrl =
  process.env.DATABASE_URL ??
  process.env.TURSO_DATABASE_URL ??
  (process.env.NODE_ENV === "production" ? undefined : "file:local.db");

if (!databaseUrl) {
  throw new Error("Configure DATABASE_URL or the Vercel Turso variables TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for persistent production SQLite.");
}

const client = createClient({
  url: databaseUrl,
  authToken: process.env.DATABASE_AUTH_TOKEN ?? process.env.TURSO_AUTH_TOKEN,
});

export const db = drizzle({ client });
