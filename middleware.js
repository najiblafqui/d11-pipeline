import { NextResponse } from 'next/server';

const COOKIE = 'd11_pass';
const SALT = 'd11-pipeline-session-v1';

async function tokenFor(pass) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(pass), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(SALT));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function middleware(request) {
  const pass = process.env.APP_PASSCODE;
  const { pathname } = request.nextUrl;

  if (
    pathname === '/unlock' ||
    pathname === '/api/unlock' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/sw.js' ||
    pathname.startsWith('/api/cron/') ||
    pathname.startsWith('/api/summary') ||
    pathname.startsWith('/api/import') ||
    pathname.startsWith('/api/contact') ||
    pathname.startsWith('/api/file') ||
    pathname.startsWith('/api/funds')
  ) {
    return NextResponse.next();
  }

  const unlocked = pass ? (await tokenFor(pass)) === request.cookies.get(COOKIE)?.value : false;
  if (unlocked) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Locked' }, { status: 401 });
  }

  const url = request.nextUrl.clone();
  url.pathname = '/unlock';
  url.search = pathname === '/' ? '' : '?next=' + encodeURIComponent(pathname + request.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp|txt|xml)$).*)'],
};
