import crypto from 'crypto';
import { getAppUrl, requireEnv } from './env';

export const OAUTH_STATE_COOKIE = 'vf_google_oauth_state';
export const OAUTH_NEXT_COOKIE = 'vf_google_oauth_next';

export interface GoogleUserProfile {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/dashboard') || raw.startsWith('//')) {
    return '/dashboard';
  }
  return raw;
}

export function getGoogleRedirectUri(requestUrl?: string): string {
  if (process.env.NEXT_PUBLIC_APP_URL?.trim()) {
    return `${getAppUrl()}/api/auth/google/callback`;
  }
  if (requestUrl) {
    try {
      const origin = new URL(requestUrl).origin;
      return `${origin}/api/auth/google/callback`;
    } catch {
      // Fallback to getAppUrl()
    }
  }
  return `${getAppUrl()}/api/auth/google/callback`;
}

export function buildGoogleAuthUrl(params: {
  state: string;
  redirectUri: string;
}): string {
  const clientId = requireEnv('GOOGLE_CLIENT_ID');
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', params.state);
  url.searchParams.set('prompt', 'select_account');
  url.searchParams.set('access_type', 'online');
  return url.toString();
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function exchangeGoogleCodeForProfile(params: {
  code: string;
  redirectUri: string;
}): Promise<GoogleUserProfile> {
  const clientId = requireEnv('GOOGLE_CLIENT_ID');
  const clientSecret = requireEnv('GOOGLE_CLIENT_SECRET');

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: params.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  const tokenData = (await tokenRes.json().catch(() => null)) as {
    access_token?: string;
    error_description?: string;
    error?: string;
  } | null;

  if (!tokenRes.ok || !tokenData?.access_token) {
    throw new Error(
      tokenData?.error_description || tokenData?.error || 'Google token exchange failed'
    );
  }

  const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  const profile = (await userRes.json().catch(() => null)) as GoogleUserProfile | null;
  if (!userRes.ok || !profile?.sub || !profile?.email) {
    throw new Error('Unable to read Google account profile');
  }
  if (!profile.email_verified) {
    throw new Error('Your Google email address must be verified to sign in');
  }

  return {
    ...profile,
    email: profile.email.trim().toLowerCase(),
  };
}
