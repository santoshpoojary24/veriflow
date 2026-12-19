'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle } from 'lucide-react';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [state, setState] = useState<'verifying' | 'verified' | 'error'>(
    token ? 'verifying' : 'error'
  );
  const [message, setMessage] = useState(
    token ? 'Verifying your email address...' : 'Verification token is missing from the link.'
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (res.ok) {
          setState('verified');
          setMessage('Your email address has been verified.');
        } else {
          setState('error');
          setMessage(data.error || 'Verification failed.');
        }
      })
      .catch(() => {
        if (!active) return;
        setState('error');
        setMessage('Network error while verifying email.');
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090B10] px-4 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111520] p-7 text-center shadow-2xl animate-scale-in">
        {state === 'verified' ? (
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400 animate-scale-in" />
        ) : state === 'error' ? (
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400 animate-scale-in" />
        ) : (
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        )}
        <h1 className="mt-4 text-lg font-semibold text-white">Email verification</h1>
        <p className="mt-2 text-sm text-slate-400">{message}</p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-medium text-white transition-all duration-150 hover:bg-brand-500 active:scale-[0.98]"
        >
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090B10]" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
