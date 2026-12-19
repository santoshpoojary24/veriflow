'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to send reset email');
        return;
      }
      setStatus(data.message);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to reset password');
        return;
      }
      router.replace('/login');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#090B10] px-4 py-12 text-slate-100">
      <div
        aria-hidden="true"
        className="bg-architectural-grid pointer-events-none absolute inset-0 opacity-45 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]"
      />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#111520]/95 p-7 shadow-2xl backdrop-blur-md animate-slide-up">
        <Link href="/" className="inline-flex items-center gap-2 font-semibold">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white">
            VF
          </span>
          <span className="text-sm">VeriFlow</span>
        </Link>

        {token ? (
          <>
            <h1 className="mt-6 text-xl font-semibold text-white">Set a new password</h1>
            <p className="mt-1 text-sm text-slate-400">
              Use at least 8 characters with one number and one special character.
            </p>
            <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
              <div>
                <label htmlFor="new-pw" className="mb-1.5 block text-xs font-medium text-slate-300">
                  New password
                </label>
                <input
                  id="new-pw"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field"
                />
              </div>
              {error ? (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 animate-fade-in">
                  {error}
                </p>
              ) : null}
              <Button type="submit" loading={loading} size="lg" className="w-full">
                Update password
              </Button>
            </form>
          </>
        ) : (
          <>
            <h1 className="mt-6 text-xl font-semibold text-white">Reset your password</h1>
            <p className="mt-1 text-sm text-slate-400">
              Enter your account email and we will send a time-limited reset link.
            </p>
            <form onSubmit={handleRequestReset} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Email address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                  placeholder="you@company.com"
                />
              </div>
              {status ? (
                <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 animate-fade-in">
                  {status}
                </p>
              ) : null}
              {error ? (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 animate-fade-in">
                  {error}
                </p>
              ) : null}
              <Button type="submit" loading={loading} size="lg" className="w-full">
                Send reset link
              </Button>
            </form>
          </>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          <Link href="/login" className="font-medium text-brand-400 transition-colors hover:text-brand-300">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090B10]" />}>
      <ForgotPasswordContent />
    </Suspense>
  );
}
