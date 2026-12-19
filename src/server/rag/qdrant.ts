import { createHash } from "node:crypto";
import { QdrantClient } from "@qdrant/js-client-rest";
import { EMBEDDING_DIMENSIONS } from "@/src/server/rag/embeddings";

export const POLICY_COLLECTION = process.env.QDRANT_COLLECTION ?? "company-policies";

export function getQdrantClient() {
  const url = process.env.QDRANT_URL;
  const apiKey = process.env.QDRANT_API_KEY;
  if (!url || !apiKey) throw new Error("Qdrant is not configured.");
  return new QdrantClient({ url, apiKey });
}

export async function ensurePolicyCollection(client = getQdrantClient()) {
  try {
    await client.getCollection(POLICY_COLLECTION);
  } catch {
    await client.createCollection(POLICY_COLLECTION, {
      vectors: { size: EMBEDDING_DIMENSIONS, distance: "Cosine" },
    });
  }
}

export function stablePointId(policyId: string) {
  const hash = createHash("sha256").update(policyId).digest("hex").slice(0, 32).split("");
  hash[12] = "5";
  hash[16] = ((parseInt(hash[16], 16) & 0x3) | 0x8).toString(16);
  const hex = hash.join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
