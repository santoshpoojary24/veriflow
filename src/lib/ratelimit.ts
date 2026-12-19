import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { requireEnv } from './env';

let redisClient: Redis | null = null;
let recipientLimiter: Ratelimit | null = null;
let apiKeyLimiter: Ratelimit | null = null;
let loginLimiter: Ratelimit | null = null;
let signupLimiter: Ratelimit | null = null;

function getRedis(): Redis {
  if (!redisClient) {
    redisClient = new Redis({
      url: requireEnv('UPSTASH_REDIS_REST_URL'),
      token: requireEnv('UPSTASH_REDIS_REST_TOKEN'),
    });
  }
  return redisClient;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  reset: number;
}

export async function checkRecipientRateLimit(
  workspaceId: string,
  recipient: string
): Promise<RateLimitResult> {
  if (!recipientLimiter) {
    recipientLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(5, '1 h'),
      prefix: 'vf:rl:recipient',
    });
  }
  const res = await recipientLimiter.limit(`${workspaceId}:${recipient.toLowerCase()}`);
  return { allowed: res.success, remaining: res.remaining, reset: res.reset };
}

export async function checkApiKeyRateLimit(apiKeyId: string): Promise<RateLimitResult> {
  if (!apiKeyLimiter) {
    apiKeyLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(100, '1 h'),
      prefix: 'vf:rl:apikey',
    });
  }
  const res = await apiKeyLimiter.limit(apiKeyId);
  return { allowed: res.success, remaining: res.remaining, reset: res.reset };
}

export async function checkLoginRateLimit(ip: string): Promise<RateLimitResult> {
  if (!loginLimiter) {
    loginLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(10, '15 m'),
      prefix: 'vf:rl:login',
    });
  }
  const res = await loginLimiter.limit(ip);
  return { allowed: res.success, remaining: res.remaining, reset: res.reset };
}

export async function checkSignupRateLimit(ip: string): Promise<RateLimitResult> {
  if (!signupLimiter) {
    signupLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(10, '15 m'),
      prefix: 'vf:rl:signup',
    });
  }
  const res = await signupLimiter.limit(ip);
  return { allowed: res.success, remaining: res.remaining, reset: res.reset };
}
