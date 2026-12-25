const SESSION_MESSAGE = 'miao-session-v1';

function toHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ba = enc.encode(a);
  const bb = enc.encode(b);
  const len = Math.max(ba.length, bb.length);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < len; i++) {
    diff |= (ba[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

export async function computeAuthToken(): Promise<string> {
  const secret = process.env.APP_ACCESS_CODE;
  if (!secret) {
    throw new Error('Missing APP_ACCESS_CODE environment variable');
  }

  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    enc.encode(SESSION_MESSAGE)
  );

  return toHex(signature);
}

export async function verifyAuthToken(value: string | undefined | null): Promise<boolean> {
  if (!value || !process.env.APP_ACCESS_CODE) return false;
  try {
    const expected = await computeAuthToken();
    return safeEqual(value, expected);
  } catch {
    return false;
  }
}
