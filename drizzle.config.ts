import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

loadEnvConfig(process.cwd());

const url = process.env.DATABASE_URL ?? process.env.TURSO_DATABASE_URL ?? "file:local.db";
const remote = !url.startsWith("file:");

export default defineConfig(
  remote
    ? {
        dialect: "turso",
        schema: "./src/server/db/schema.ts",
        out: "./drizzle",
        dbCredentials: {
          url,
          authToken: process.env.DATABASE_AUTH_TOKEN ?? process.env.TURSO_AUTH_TOKEN,
        },
      }
    : {
        dialect: "sqlite",
        schema: "./src/server/db/schema.ts",
        out: "./drizzle",
        dbCredentials: { url },
      },
);
