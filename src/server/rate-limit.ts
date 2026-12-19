import { db } from "@/src/server/db";

export async function allowRequest(bucketKey: string, maxHits = 12): Promise<boolean> {
  const windowStart = Math.floor(Date.now() / 60_000) * 60_000;
  const result = await db.$client.execute({
    sql: `INSERT INTO rate_limits (bucket_key, window_started_at, hits)
          VALUES (?, ?, 1)
          ON CONFLICT(bucket_key) DO UPDATE SET
            window_started_at = CASE WHEN rate_limits.window_started_at < ? THEN excluded.window_started_at ELSE rate_limits.window_started_at END,
            hits = CASE WHEN rate_limits.window_started_at < ? THEN 1 ELSE rate_limits.hits + 1 END
          RETURNING hits`,
    args: [bucketKey, windowStart, windowStart, windowStart],
  });

  return Number(result.rows[0]?.hits ?? maxHits + 1) <= maxHits;
}
