import { afterEach, describe, expect, it } from 'vitest';
import {
  buildGoogleAuthUrl,
  generateOAuthState,
  getGoogleRedirectUri,
  sanitizeNextPath,
  timingSafeEqualStrings,
} from '@/lib/google-oauth';

describe('Google OAuth Helper', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('generates 64-character hex CSRF states and compares in constant time', () => {
    const s1 = generateOAuthState();
    const s2 = generateOAuthState();
    expect(s1).toHaveLength(64);
    expect(s1).not.toBe(s2);
    expect(timingSafeEqualStrings(s1, s1)).toBe(true);
    expect(timingSafeEqualStrings(s1, s2)).toBe(false);
    expect(timingSafeEqualStrings('short', 'longer')).toBe(false);
  });

  it('blocks open redirects in next path sanitization', () => {
    expect(sanitizeNextPath('/dashboard/templates')).toBe('/dashboard/templates');
    expect(sanitizeNextPath('https://evil.example.com')).toBe('/dashboard');
    expect(sanitizeNextPath('//evil.example.com/dashboard')).toBe('/dashboard');
    expect(sanitizeNextPath('/login')).toBe('/dashboard');
    expect(sanitizeNextPath(null)).toBe('/dashboard');
  });

  it('builds a valid Google OAuth authorization URL', () => {
    process.env.GOOGLE_CLIENT_ID = '123456.apps.googleusercontent.com';
    process.env.NEXT_PUBLIC_APP_URL = 'https://veriflow.example.com';

    const redirectUri = getGoogleRedirectUri();
    expect(redirectUri).toBe('https://veriflow.example.com/api/auth/google/callback');

    const authUrl = new URL(
      buildGoogleAuthUrl({ state: 'abc123', redirectUri })
    );
    expect(authUrl.origin).toBe('https://accounts.google.com');
    expect(authUrl.searchParams.get('client_id')).toBe('123456.apps.googleusercontent.com');
    expect(authUrl.searchParams.get('scope')).toBe('openid email profile');
    expect(authUrl.searchParams.get('state')).toBe('abc123');
    expect(authUrl.searchParams.get('redirect_uri')).toBe(redirectUri);
  });
});
