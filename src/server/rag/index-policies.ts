import { eq } from "drizzle-orm";
import { db } from "@/src/server/db";
import { policyDocuments } from "@/src/server/db/schema";
import { embedText } from "@/src/server/rag/embeddings";
import { ensurePolicyCollection, getQdrantClient, POLICY_COLLECTION, stablePointId } from "@/src/server/rag/qdrant";

export async function indexCompanyPolicies() {
  const client = getQdrantClient();
  await ensurePolicyCollection(client);
  const documents = await db.select().from(policyDocuments).where(eq(policyDocuments.enabled, true));
  const points = [];

  for (const document of documents) {
    const vector = await embedText(`${document.title}\n${document.content}`);
    points.push({
      id: stablePointId(document.id),
      vector,
      payload: {
        policyId: document.id,
        title: document.title,
        source: document.source,
        content: document.content,
        version: document.version,
      },
    });
  }

  if (points.length) {
    await client.upsert(POLICY_COLLECTION, { points, wait: true });
  }
  return { indexed: points.length, collection: POLICY_COLLECTION };
}
