import { NextResponse } from 'next/server';

const COOKIE = 'd11_pass';
const SALT = 'd11-pipeline-session-v1';

async function tokenFor(pass) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(pass), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(SALT));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const pass = process.env.APP_PASSCODE;
  if (!pass) {
    return NextResponse.json({ error: 'This board has no passcode configured.' }, { status: 500 });
  }
  let code = '';
  try {
    const body = await request.json();
    code = String(body.code || '').trim().toUpperCase();
  } catch (e) {
    code = '';
  }
  if (!same(code, pass.trim().toUpperCase())) {
    return NextResponse.json({ error: 'Wrong code.' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await tokenFor(pass), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
