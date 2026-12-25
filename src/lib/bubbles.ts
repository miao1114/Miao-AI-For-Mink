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

export function cleanBubbleText(raw: string): string {
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^\s*(?:Miao(?:\s*AI)?|Anh)\s*:\s*/i, '')
    .replace(/\*\*/g, '')
    .trim();
}

/**
 * Extracts only bubbles that are definitively completed (followed by `|||`)
 * during an active stream. Never flushes the trailing incomplete segment.
 */
export function extractCompletedStreamBubbles(buffer: string): string[] {
  const withoutClosedThink = buffer.replace(/<think>[\s\S]*?<\/think>/gi, '');
  if (/<think>/i.test(withoutClosedThink)) {
    return [];
  }

  const segments = withoutClosedThink.split(/\|{3,}/);
  if (segments.length <= 1) return [];

  return segments.slice(0, -1).map(cleanBubbleText).filter(Boolean);
}

/**
 * Extracts all bubbles after the stream has completely finished (`[DONE]`).
 * Strips closed `<think>...</think>` blocks and any dangling unclosed `<think>`.
 */
export function extractFinalStreamBubbles(buffer: string): string[] {
  const cleaned = buffer
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    .trim();

  return splitBubbles(cleaned).map(cleanBubbleText).filter(Boolean);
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
