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
  const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

  try {
    process.env.VERCEL = "1";
    process.env.NODE_ENV = "production";
    for (const key of keys.slice(2)) delete process.env[key];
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
    for (const key of keys) {
      const value = original[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    vi.resetModules();
    vi.clearAllMocks();
  }
});
