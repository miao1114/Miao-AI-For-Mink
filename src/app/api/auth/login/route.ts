import { NextRequest, NextResponse } from 'next/server';
import { computeAuthToken, safeEqual } from '@/lib/auth';
import { AUTH_COOKIE, AUTH_COOKIE_MAX_AGE } from '@/lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const expected = process.env.APP_ACCESS_CODE;
  if (!expected) {
    return NextResponse.json(
      { error: 'Chưa cấu hình APP_ACCESS_CODE trên máy chủ.' },
      { status: 500 }
    );
  }

  let code = '';
  try {
    const body = (await req.json()) as { code?: unknown };
    code = typeof body.code === 'string' ? body.code : '';
  } catch {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
  }

  if (!safeEqual(code, expected)) {
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: 'Mã truy cập chưa đúng rồi em ơi 🥺' }, { status: 401 });
  }

  const token = await computeAuthToken();
  const res = NextResponse.json({ ok: true });
  res.cookies.set({
    name: AUTH_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: AUTH_COOKIE_MAX_AGE,
  });
  return res;
}
