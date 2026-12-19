import { InferenceClient } from "@huggingface/inference";

const embeddingModel =
  process.env.HUGGINGFACE_EMBEDDING_MODEL ?? "sentence-transformers/all-MiniLM-L6-v2";

export async function embedText(text: string): Promise<number[]> {
  const token = process.env.HUGGINGFACE_API_TOKEN;
  if (!token) throw new Error("HUGGINGFACE_API_TOKEN is not configured.");

  const client = new InferenceClient(token);
  const output = await client.featureExtraction({ model: embeddingModel, inputs: text });
  const first = output[0];
  if (typeof first === "number") return output as number[];
  if (Array.isArray(first) && typeof first[0] === "number") return first as number[];
  if (Array.isArray(first) && Array.isArray(first[0])) {
    const rows = first as number[][];
    return rows[0];
  }
  throw new Error("Hugging Face returned an unsupported embedding shape.");
}

export const EMBEDDING_DIMENSIONS = 384;
