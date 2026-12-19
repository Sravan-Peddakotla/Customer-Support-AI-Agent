import type { SupportIntent } from "@/src/server/agent/types";

const patterns: Array<[SupportIntent, RegExp]> = [
  ["damaged", /\b(damaged|broken|defective|faulty|cracked|leaking|wrong item|arrived broken)\b/i],
  ["refund", /\b(refund|money back|charge back|return my payment)\b/i],
  ["replacement", /\b(replacement|replace|exchange|swap it)\b/i],
  ["return", /\b(return|send back|take it back)\b/i],
  ["tracking", /\b(track|tracking|where is|delivery|deliver|late|delayed|arrive)\b/i],
  ["policy", /\b(policy|eligible|eligibility|how many days|return window)\b/i],
];

export function classifyIntent(message: string): SupportIntent {
  for (const [intent, pattern] of patterns) {
    if (pattern.test(message)) return intent;
  }
  return "general";
}
