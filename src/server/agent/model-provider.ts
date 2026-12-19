import { createGroq } from "@ai-sdk/groq";

export function getSupportModel() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  const provider = createGroq({ apiKey });
  return provider(process.env.GROQ_MODEL ?? "openai/gpt-oss-120b");
}

export function getModelProviderStatus() {
  return process.env.GROQ_API_KEY ? "groq" : "fallback";
}
