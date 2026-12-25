/**
 * Splits a Miao message into chat bubbles using `|||` (or 3+ pipes).
 * Falls back to splitting on blank lines if there is only one segment containing `\n\n`.
 */
export function splitBubbles(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const parts = trimmed
    .split(/\s*\|{3,}\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length === 1 && parts[0].includes('\n\n')) {
    return parts[0]
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  return parts;
}

/**
 * Cleans raw assistant output before saving to DB or sending as proactive push.
 */
export function sanitizeAssistant(text: string): string {
  let out = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
  out = out.replace(/^\s*(?:Miao(?:\s*AI)?|Anh)\s*:\s*/i, '');
  out = out.replace(/\*\*/g, '');
  out = out.trim();
  out = out.replace(/^(?:\|{3,}\s*)+/, '').replace(/(?:\s*\|{3,})+$/, '');
  return out.trim();
}
