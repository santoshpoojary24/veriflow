import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { requireEnv } from './env';
import { query } from './db';

export const ACCESS_COOKIE = 'vf_session';
export const REFRESH_COOKIE = 'vf_refresh';

const ACCESS_TTL_SECONDS = 60 * 15;
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 7;

export interface SessionPayload {
  sub: string;
  email: string;
  type: 'access' | 'refresh';
}

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  email_verified: boolean;
  avatar_url: string | null;
  auth_provider: 'email' | 'google' | 'both';
  has_password: boolean;
  created_at: string;
}

export type WorkspaceRole = 'owner' | 'admin' | 'developer' | 'viewer';

function getJwtSecretBytes(secretOverride?: string): Uint8Array {
  const secret = secretOverride ?? requireEnv('JWT_SECRET');
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signToken(
  userId: string,
  email: string,
  type: 'access' | 'refresh',
  secretOverride?: string
): Promise<string> {
  const ttl = type === 'access' ? ACCESS_TTL_SECONDS : REFRESH_TTL_SECONDS;
  return new SignJWT({ email, type })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(getJwtSecretBytes(secretOverride));
}

export async function verifyToken(
  token: string,
  expectedType?: 'access' | 'refresh',
  secretOverride?: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(secretOverride), {
      algorithms: ['HS256'],
    });
    if (!payload.sub || typeof payload.email !== 'string') {
      return null;
    }
    const tokenType = payload.type === 'refresh' ? 'refresh' : 'access';
    if (expectedType && tokenType !== expectedType) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      type: tokenType,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookies(userId: string, email: string): Promise<void> {
  const [accessToken, refreshToken] = await Promise.all([
    signToken(userId, email, 'access'),
    signToken(userId, email, 'refresh'),
  ]);

  const isProd = process.env.NODE_ENV === 'production';
  const cookieStore = cookies();

  cookieStore.set(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: ACCESS_TTL_SECONDS,
  });

  cookieStore.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: REFRESH_TTL_SECONDS,
  });
}

export function clearSessionCookies(): void {
  const cookieStore = cookies();
  cookieStore.set(ACCESS_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  cookieStore.set(REFRESH_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = cookies();
  const access = cookieStore.get(ACCESS_COOKIE)?.value;
  let payload = access ? await verifyToken(access, 'access') : null;

  if (!payload) {
    const refresh = cookieStore.get(REFRESH_COOKIE)?.value;
    if (refresh) {
      payload = await verifyToken(refresh, 'refresh');
      if (payload) {
        try {
          const newAccess = await signToken(payload.sub, payload.email, 'access');
          cookieStore.set(ACCESS_COOKIE, newAccess, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: ACCESS_TTL_SECONDS,
          });
        } catch {
          // Server components cannot mutate cookies
        }
      }
    }
  }

  if (!payload) return null;

  const result = await query<AuthUser>(
    `SELECT id, email, name, email_verified, avatar_url,
            COALESCE(auth_provider, 'email') AS auth_provider,
            (password_hash IS NOT NULL) AS has_password,
            created_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [payload.sub]
  );

  return result.rows[0] ?? null;
}

export async function requireWorkspaceAccess(
  userId: string,
  workspaceId: string,
  allowedRoles?: WorkspaceRole[]
): Promise<{ role: WorkspaceRole } | null> {
  const result = await query<{ role: WorkspaceRole }>(
    `SELECT role
     FROM workspace_members
     WHERE workspace_id = $1 AND user_id = $2
     LIMIT 1`,
    [workspaceId, userId]
  );

  const membership = result.rows[0];
  if (!membership) return null;
  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    return null;
  }
  return membership;
}

export function generateOpaqueToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

export function hashOpaqueToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}
