import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInBackground } from '@/lib/background';
import { isDirectSupabaseIpv6Url } from '@/lib/db';
import { getAppUrl } from '@/lib/env';

describe('Vercel Serverless Compatibility', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('@vercel/request-context')];
  });

  it('resolves app URL across explicit, Vercel production, preview, and local envs', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_URL;
    expect(getAppUrl()).toBe('http://localhost:3000');

    process.env.VERCEL_URL = 'veriflow-preview.vercel.app';
    expect(getAppUrl()).toBe('https://veriflow-preview.vercel.app');

    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'veriflow.vercel.app';
    expect(getAppUrl()).toBe('https://veriflow.vercel.app');

    process.env.NEXT_PUBLIC_APP_URL = 'https://auth.example.com/';
    expect(getAppUrl()).toBe('https://auth.example.com');
  });

  it('detects IPv6-only Supabase direct URLs vs IPv4 pooler URLs', () => {
    expect(
      isDirectSupabaseIpv6Url('postgresql://postgres:pass@db.abcdefghijkl.supabase.co:5432/postgres')
    ).toBe(true);
    expect(
      isDirectSupabaseIpv6Url(
        'postgresql://postgres.abcdefghijkl:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres'
      )
    ).toBe(false);
  });

  it('delegates background tasks to Vercel waitUntil when present', async () => {
    const waitUntil = vi.fn();
    (globalThis as Record<symbol, unknown>)[Symbol.for('@vercel/request-context')] = {
      get: () => ({ waitUntil }),
    };

    await runInBackground(Promise.resolve('done'));
    expect(waitUntil).toHaveBeenCalledTimes(1);
  });
});
