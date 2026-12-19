import { NextResponse } from 'next/server';
import { isDirectSupabaseIpv6Url, query } from '@/lib/db';
import { getAppUrl, hasEnv, isVercelRuntime } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const configured = {
    database: hasEnv('DATABASE_URL'),
    jwt_secret: hasEnv('JWT_SECRET'),
    otp_salt: hasEnv('OTP_SALT_SECRET'),
    upstash_redis: hasEnv('UPSTASH_REDIS_REST_URL') && hasEnv('UPSTASH_REDIS_REST_TOKEN'),
    gmail_smtp: hasEnv('GMAIL_USER') && hasEnv('GMAIL_APP_PASSWORD'),
    textbee_sms: hasEnv('TEXTBEE_API_KEY'),
    gemini_ai: hasEnv('GEMINI_API_KEY'),
    google_oauth: hasEnv('GOOGLE_CLIENT_ID') && hasEnv('GOOGLE_CLIENT_SECRET'),
  };

  const warnings: string[] = [];
  if (
    isVercelRuntime() &&
    process.env.DATABASE_URL &&
    isDirectSupabaseIpv6Url(process.env.DATABASE_URL)
  ) {
    warnings.push(
      'DATABASE_URL uses Supabase Direct (IPv6-only). Switch to Supabase Session Pooler (port 5432) for Vercel IPv4 compatibility.'
    );
  }

  try {
    await query('SELECT 1');
    return NextResponse.json({
      ok: true,
      database: 'connected',
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
      region: process.env.VERCEL_REGION || 'local',
      app_url: getAppUrl(),
      configured,
      warnings,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        database: 'disconnected',
        environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
        region: process.env.VERCEL_REGION || 'local',
        configured,
        warnings,
        error: err instanceof Error ? err.message : 'unknown_error',
      },
      { status: 503 }
    );
  }
}
