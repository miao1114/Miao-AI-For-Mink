import { NextRequest, NextResponse } from 'next/server';
import { verifyAuthToken } from './lib/auth';
import { AUTH_COOKIE } from './lib/constants';

export async function middleware(req: NextRequest) {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  const valid = await verifyAuthToken(token);

  if (valid) {
    return NextResponse.next();
  }

  if (req.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = '/login';
  loginUrl.search = '';
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.png|icons/|manifest.json|sw.js|login|api/auth|api/cron).*)',
  ],
};
