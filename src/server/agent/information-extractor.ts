export function extractCustomerInformation(message: string) {
  const normalized = message.trim();
  const comparable = normalized.replace(/[’‘]/g, "'");
  const reasonMatch = normalized.match(/(?:because|reason(?: is)?|since|it arrived|it was)\s+(.+)/i);
  const reason = reasonMatch?.[1]?.trim() ?? null;
  const isDecline = /\b(no|no thanks|no thank you|decline|not interested|don't keep|do not keep|don't want to keep|do not want to keep|send it back|continue with (?:the )?return|proceed with (?:the )?return|(?:i want|i'd like|i would like|i need|let's) to return|return (?:it|this(?: item| product)?))\b/i.test(comparable);
  const isAcceptance = /\b(keep it|i'll keep|i will keep|yes,? keep|keep the product|rather keep|don't want to return|do not want to return|i'd prefer to keep)\b/i.test(comparable);
  const isDamaged = /\b(damaged|broken|defective|faulty|cracked|leaking)\b/i.test(normalized);
  const isGenericRequest = /^(?:(?:please|i want|i need|i would like|i'd like|can you|could you)\s+)*(?:to\s+)?(?:a\s+)?(?:refund|return|replacement|replace)(?:\s+(?:request|this (?:item|product)|it))?[.!? ]*$/i.test(comparable);
  const hasSpecificDetails = normalized.length >= 12 && !isGenericRequest && !/^(no|no thanks|yes|okay|ok|sure)[.! ]*$/i.test(normalized);

  return {
    reason: reason ?? (hasSpecificDetails && !isDecline && !isAcceptance ? normalized : null),
    isDecline,
    isAcceptance,
    isDamaged,
  };
}
