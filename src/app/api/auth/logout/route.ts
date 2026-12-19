import { NextResponse } from 'next/server';
import { clearSessionCookies } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  clearSessionCookies();
  return NextResponse.json({ success: true });
}
