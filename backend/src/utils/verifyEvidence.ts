function normalize(value: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[“”‘’'`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function verifyEvidence(source: string, quote: string | null | undefined): string | null {
  if (!quote?.trim()) return null;
  const exactQuote = quote.trim().replace(/^['“”]+|['“”]+$/g, "").trim();
  const normalizedQuote = normalize(exactQuote);
  if (!normalizedQuote || normalizedQuote.length < 4) return null;
  const normalizedSource = ` ${normalize(source)} `;
  if (exactQuote.length > 2000 || !normalizedSource.includes(` ${normalizedQuote} `)) return null;
  return exactQuote;
}
