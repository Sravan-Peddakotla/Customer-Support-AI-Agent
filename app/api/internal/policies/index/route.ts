import { timingSafeEqual } from "node:crypto";
import { initializeVercelEphemeralDatabase } from "@/src/server/db";
import { indexCompanyPolicies } from "@/src/server/rag/index-policies";

export const maxDuration = 60;

export async function POST(request: Request) {
  const expected = process.env.POLICY_INDEX_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || !supplied || !safeEqual(expected, supplied)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }
  await initializeVercelEphemeralDatabase();
  try {
    return Response.json(await indexCompanyPolicies());
  } catch (error) {
    console.error("Policy indexing failed", error);
    return Response.json({ error: "Policy indexing failed. Check Hugging Face and Qdrant configuration." }, { status: 503 });
  }
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
