import crypto from 'crypto';
import { runInBackground } from './background';
import { query } from './db';

export type ApiKeyMode = 'test' | 'live';
export type ApiKeyScope = 'otp:generate' | 'otp:verify' | 'analytics:read';

export interface GeneratedApiKey {
  plaintext: string;
  keyHash: string;
  keyPrefix: string;
}

export interface AuthenticatedApiKey {
  id: string;
  workspace_id: string;
  label: string;
  key_prefix: string;
  mode: ApiKeyMode;
  scopes: ApiKeyScope[];
  ip_whitelist: string[];
  workspace_name: string;
  otp_length: number;
  otp_expiry_seconds: number;
  otp_type: 'numeric' | 'alphanumeric';
}

const API_KEY_REGEX = /^vk_(test|live)_[a-f0-9]{48}$/;

export function generateApiKey(mode: ApiKeyMode): GeneratedApiKey {
  const raw = crypto.randomBytes(24).toString('hex');
  const plaintext = `vk_${mode}_${raw}`;
  const keyHash = hashApiKey(plaintext);
  const keyPrefix = plaintext.slice(0, 12);
  return { plaintext, keyHash, keyPrefix };
}

export function hashApiKey(plaintext: string): string {
  return crypto.createHash('sha256').update(plaintext).digest('hex');
}

export function isValidApiKeyFormat(token: string): boolean {
  return API_KEY_REGEX.test(token);
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization') ?? request.headers.get('Authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() ?? null;
}

export function hasScope(scopes: string[], required: ApiKeyScope): boolean {
  return scopes.includes(required);
}

export async function authenticateApiKey(
  request: Request,
  requiredScope: ApiKeyScope,
  clientIp?: string
): Promise<
  | { ok: true; key: AuthenticatedApiKey }
  | { ok: false; status: number; error: string }
> {
  const token = extractBearerToken(request);
  if (!token || !isValidApiKeyFormat(token)) {
    return { ok: false, status: 401, error: 'invalid_api_key' };
  }

  const keyHash = hashApiKey(token);
  const result = await query<AuthenticatedApiKey>(
    `SELECT
       k.id,
       k.workspace_id,
       k.label,
       k.key_prefix,
       k.mode,
       k.scopes,
       k.ip_whitelist,
       w.name AS workspace_name,
       w.otp_length,
       w.otp_expiry_seconds,
       w.otp_type
     FROM api_keys k
     JOIN workspaces w ON w.id = k.workspace_id
     WHERE k.key_hash = $1 AND k.revoked = FALSE
     LIMIT 1`,
    [keyHash]
  );

  const key = result.rows[0];
  if (!key) {
    return { ok: false, status: 401, error: 'invalid_api_key' };
  }

  if (!hasScope(key.scopes, requiredScope)) {
    return { ok: false, status: 403, error: 'insufficient_scope' };
  }

  if (key.ip_whitelist && key.ip_whitelist.length > 0 && clientIp) {
    if (!key.ip_whitelist.includes(clientIp)) {
      return { ok: false, status: 403, error: 'ip_not_allowed' };
    }
  }

  await runInBackground(
    query('UPDATE api_keys SET last_used_at = NOW() WHERE id = $1', [key.id])
  );

  return { ok: true, key };
}
