import "server-only";

import { join } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { seedDemoData, seedPolicyDocuments } from "./db/seed-data.mjs";

type Database = ReturnType<typeof drizzle>;

let database: Database | undefined;
let ephemeralInitialization: Promise<void> | undefined;

function getDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.TURSO_DATABASE_URL ||
    (process.env.VERCEL === "1"
      ? "file:/tmp/my-agent.db"
      : process.env.NODE_ENV === "production"
        ? undefined
        : "file:local.db")
  );
}

function getDatabase(): Database {
  if (database) return database;

  const databaseUrl = getDatabaseUrl();

  if (!databaseUrl) {
    throw new Error(
      "Set DATABASE_URL to a SQLite file or remote SQLite-compatible database in production.",
    );
  }

  const client = createClient({
    url: databaseUrl,
    authToken: process.env.DATABASE_AUTH_TOKEN ?? process.env.TURSO_AUTH_TOKEN,
  });
  database = drizzle({ client });
  return database;
}

export async function initializeVercelEphemeralDatabase(): Promise<void> {
  const databaseUrl = getDatabaseUrl();
  if (process.env.VERCEL !== "1" || !databaseUrl?.startsWith("file:")) return;

  if (!ephemeralInitialization) {
    ephemeralInitialization = (async () => {
      const instance = getDatabase();
      await migrate(instance, { migrationsFolder: join(process.cwd(), "drizzle") });
      await seedDemoData(instance.$client);
      await seedPolicyDocuments(instance.$client);
    })();
  }

  await ephemeralInitialization;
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
