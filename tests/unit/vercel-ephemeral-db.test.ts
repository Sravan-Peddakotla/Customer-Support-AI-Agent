import { expect, it, vi } from "vitest";

const {
  client,
  createClientMock,
  drizzleMock,
  migrateMock,
} = vi.hoisted(() => {
  const client = { batch: vi.fn(async () => []) };
  return {
    client,
    createClientMock: vi.fn(() => client),
    drizzleMock: vi.fn(() => ({ $client: client })),
    migrateMock: vi.fn(async () => undefined),
  };
});

vi.mock("@libsql/client", () => ({ createClient: createClientMock }));
vi.mock("drizzle-orm/libsql", () => ({ drizzle: drizzleMock }));
vi.mock("drizzle-orm/libsql/migrator", () => ({ migrate: migrateMock }));

it("migrates and seeds a temporary database for Vercel production without database env vars", async () => {
  const keys = [
    "VERCEL",
    "NODE_ENV",
    "DATABASE_URL",
    "TURSO_DATABASE_URL",
    "DATABASE_AUTH_TOKEN",
    "TURSO_AUTH_TOKEN",
  ] as const;

  try {
    for (const key of keys) {
      vi.stubEnv(key, key === "VERCEL" ? "1" : key === "NODE_ENV" ? "production" : undefined);
    }
    vi.resetModules();

    const { initializeVercelEphemeralDatabase } = await import("../../src/server/db");
    await initializeVercelEphemeralDatabase();

    expect(createClientMock).toHaveBeenCalledWith({
      url: "file:/tmp/my-agent.db",
      authToken: undefined,
    });
    expect(migrateMock).toHaveBeenCalledTimes(1);
    expect(client.batch).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.clearAllMocks();
  }
});
