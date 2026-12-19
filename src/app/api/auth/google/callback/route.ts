import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, REFRESH_COOKIE, signToken } from '@/lib/auth';
import { withTransaction } from '@/lib/db';
import {
  OAUTH_NEXT_COOKIE,
  OAUTH_STATE_COOKIE,
  exchangeGoogleCodeForProfile,
  getGoogleRedirectUri,
  sanitizeNextPath,
  timingSafeEqualStrings,
} from '@/lib/google-oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

function clearOAuthCookies(response: NextResponse) {
  const isProd = process.env.NODE_ENV === 'production';
  response.cookies.set(OAUTH_STATE_COOKIE, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  response.cookies.set(OAUTH_NEXT_COOKIE, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

function redirectWithError(requestUrl: string, code: string) {
  const loginUrl = new URL('/login', requestUrl);
  loginUrl.searchParams.set('error', code);
  const response = NextResponse.redirect(loginUrl);
  response.headers.set('Cache-Control', 'no-store');
  clearOAuthCookies(response);
  return response;
}

export async function GET(request: NextRequest) {
  const oauthError = request.nextUrl.searchParams.get('error');
  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');

  const storedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const nextPath = sanitizeNextPath(request.cookies.get(OAUTH_NEXT_COOKIE)?.value);

  if (oauthError) {
    return redirectWithError(request.url, 'google_cancelled');
  }

  if (!code || !state || !storedState || !timingSafeEqualStrings(state, storedState)) {
    return redirectWithError(request.url, 'google_state_invalid');
  }

  try {
    const redirectUri = getGoogleRedirectUri(request.url);
    const profile = await exchangeGoogleCodeForProfile({ code, redirectUri });

    const user = await withTransaction(async (client) => {
      const existing = await client.query<{
        id: string;
        email: string;
        password_hash: string | null;
        google_id: string | null;
      }>(
        `SELECT id, email, password_hash, google_id
         FROM users
         WHERE google_id = $1 OR email = $2
         LIMIT 1`,
        [profile.sub, profile.email]
      );

      let userId: string;
      let userEmail: string;

      if (existing.rows[0]) {
        const row = existing.rows[0];
        const nextProvider = row.password_hash ? 'both' : 'google';
        const updated = await client.query<{ id: string; email: string }>(
          `UPDATE users
           SET google_id = COALESCE(google_id, $2),
               auth_provider = $3,
               email_verified = TRUE,
               name = COALESCE(NULLIF(name, ''), $4),
               avatar_url = COALESCE($5, avatar_url)
           WHERE id = $1
           RETURNING id, email`,
          [row.id, profile.sub, nextProvider, profile.name ?? null, profile.picture ?? null]
        );
        userId = updated.rows[0].id;
        userEmail = updated.rows[0].email;
      } else {
        const inserted = await client.query<{ id: string; email: string }>(
          `INSERT INTO users (email, password_hash, google_id, auth_provider, name, email_verified, avatar_url)
           VALUES ($1, NULL, $2, 'google', $3, TRUE, $4)
           RETURNING id, email`,
          [
            profile.email,
            profile.sub,
            (profile.name || profile.email.split('@')[0]).slice(0, 100),
            profile.picture ?? null,
          ]
        );
        userId = inserted.rows[0].id;
        userEmail = inserted.rows[0].email;
      }

      await client.query(
        `UPDATE workspace_members
         SET user_id = $1
         WHERE invited_email = $2 AND user_id IS NULL`,
        [userId, userEmail]
      );

      await client.query('DELETE FROM registration_otps WHERE email = $1', [userEmail]);

      return { id: userId, email: userEmail };
    });

    const [accessToken, refreshToken] = await Promise.all([
      signToken(user.id, user.email, 'access'),
      signToken(user.id, user.email, 'refresh'),
    ]);

    const isProd = process.env.NODE_ENV === 'production';
    const response = NextResponse.redirect(new URL(nextPath, request.url));
    response.headers.set('Cache-Control', 'no-store');
    clearOAuthCookies(response);

    response.cookies.set(ACCESS_COOKIE, accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 15,
    });

    response.cookies.set(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error('[Google OAuth Callback Error]', err);
    return redirectWithError(request.url, 'google_auth_failed');
  }
}
