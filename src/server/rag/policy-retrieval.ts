import { desc, eq } from "drizzle-orm";
import { db } from "@/src/server/db";
import { policyDocuments } from "@/src/server/db/schema";
import { embedText } from "@/src/server/rag/embeddings";
import { getQdrantClient, POLICY_COLLECTION } from "@/src/server/rag/qdrant";

export type PolicyMatch = {
  id: string;
  title: string;
  source: string;
  content: string;
  score: number;
};

export async function searchCompanyPolicy(query: string, limit = 3): Promise<PolicyMatch[]> {
  if (process.env.HUGGINGFACE_API_TOKEN && process.env.QDRANT_URL && process.env.QDRANT_API_KEY) {
    try {
      const vector = await embedText(query);
      const response = await getQdrantClient().query(POLICY_COLLECTION, {
        query: vector,
        limit,
        with_payload: true,
      });
      const matches = response.points.flatMap((point) => {
        const payload = point.payload as Record<string, unknown> | null;
        if (!payload || typeof payload.policyId !== "string") return [];
        return [{
          id: payload.policyId,
          title: String(payload.title ?? "Company policy"),
          source: String(payload.source ?? "Company policies"),
          content: String(payload.content ?? ""),
          score: point.score,
        }];
      });
      if (matches.length) return matches;
    } catch (error) {
      console.error("Policy vector search failed; using local policy search.", error);
    }
  }

  return lexicalSearch(query, limit);
}

async function lexicalSearch(query: string, limit: number): Promise<PolicyMatch[]> {
  const documents = await db
    .select({ id: policyDocuments.id, title: policyDocuments.title, source: policyDocuments.source, content: policyDocuments.content })
    .from(policyDocuments)
    .where(eq(policyDocuments.enabled, true))
    .orderBy(desc(policyDocuments.effectiveAt));
  const terms = [...new Set(query.toLowerCase().match(/[a-z0-9]+/g) ?? [])].filter((term) => term.length > 2);
  return documents
    .map((document) => {
      const text = `${document.title} ${document.content}`.toLowerCase();
      const hits = terms.filter((term) => text.includes(term)).length;
      return { ...document, score: terms.length ? hits / terms.length : 0 };
    })
    .filter((document) => document.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
