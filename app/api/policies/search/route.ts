import { z } from "zod";
import { initializeVercelEphemeralDatabase } from "@/src/server/db";
import { searchCompanyPolicy } from "@/src/server/rag/policy-retrieval";
import { allowRequest } from "@/src/server/rate-limit";
import { DEMO_CUSTOMER } from "@/src/server/demo-customer";

const searchSchema = z.object({ query: z.string().trim().min(3).max(300) });

export async function POST(request: Request) {
  await initializeVercelEphemeralDatabase();
  if (!await allowRequest(`policy:${DEMO_CUSTOMER.id}`, 20)) {
    return Response.json({ error: "Please wait before searching policies again." }, { status: 429 });
  }
  const parsed = searchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Search query must be 3 to 300 characters." }, { status: 400 });
  const policies = await searchCompanyPolicy(parsed.data.query);
  return Response.json({ policies }, { headers: { "Cache-Control": "no-store" } });
}
