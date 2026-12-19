import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { hasEnv } from '@/lib/env';
import {
  OAUTH_NEXT_COOKIE,
  OAUTH_STATE_COOKIE,
  buildGoogleAuthUrl,
  generateOAuthState,
  getGoogleRedirectUri,
  sanitizeNextPath,
} from '@/lib/google-oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const nextPath = sanitizeNextPath(url.searchParams.get('next'));

  if (!hasEnv('GOOGLE_CLIENT_ID') || !hasEnv('GOOGLE_CLIENT_SECRET')) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('error', 'google_not_configured');
    return NextResponse.redirect(loginUrl);
  }

  const state = generateOAuthState();
  const redirectUri = getGoogleRedirectUri(request.url);
  const authUrl = buildGoogleAuthUrl({ state, redirectUri });

  const isProd = process.env.NODE_ENV === 'production';
  const cookieStore = cookies();

  cookieStore.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });

  cookieStore.set(OAUTH_NEXT_COOKIE, nextPath, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });

  return NextResponse.redirect(authUrl);
}
