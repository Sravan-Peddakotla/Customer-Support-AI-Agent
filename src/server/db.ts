import "server-only";

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

type Database = ReturnType<typeof drizzle>;

let database: Database | undefined;

function getDatabase(): Database {
  if (database) return database;

  const databaseUrl =
    process.env.DATABASE_URL ??
    process.env.TURSO_DATABASE_URL ??
    (process.env.NODE_ENV === "production" ? undefined : "file:local.db");

  if (!databaseUrl) {
    throw new Error(
      "Configure DATABASE_URL or the Vercel Turso variables TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for persistent production SQLite.",
    );
  }

  const client = createClient({
    url: databaseUrl,
    authToken: process.env.DATABASE_AUTH_TOKEN ?? process.env.TURSO_AUTH_TOKEN,
  });
  database = drizzle({ client });
  return database;
}

// Defer configuration checks and client creation until a handler actually queries the database.
// Next.js can then collect route data during build without production secrets being present.
export const db = new Proxy({} as Database, {
  get(_target, property) {
    const instance = getDatabase();
    const value = Reflect.get(instance, property, instance) as unknown;
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
