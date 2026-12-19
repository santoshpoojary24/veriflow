'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Circle, Eye, EyeOff, MailCheck, RotateCcw } from 'lucide-react';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { OTPInput } from '@/components/otp/OTPInput';
import { Button } from '@/components/ui/Button';

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpCode, setOtpCode] = useState('');
  const [otpStatus, setOtpStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const checks = [
    { label: 'At least 8 characters', ok: password.length >= 8 },
    { label: 'Contains a number', ok: /[0-9]/.test(password) },
    { label: 'Contains a special character', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const passedCount = checks.filter((c) => c.ok).length;
  const allChecksValid = passedCount === checks.length;

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allChecksValid) {
      setError('Please meet all password requirements.');
      return;
    }

    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to send verification code');
        return;
      }
      setEmail(data.email || email);
      setOtpCode('');
      setOtpStatus('idle');
      setCooldown(data.cooldown ?? 30);
      setInfo('We sent a 6-digit verification code to your inbox.');
      setStep('otp');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (submittedCode?: string) => {
    const candidate = (submittedCode ?? otpCode).trim();
    if (candidate.length !== 6) {
      setError('Enter the 6-digit verification code from your email.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: candidate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpStatus('error');
        setError(
          data.attempts_remaining !== undefined
            ? `${data.error} (${data.attempts_remaining} attempts remaining)`
            : data.error || 'Verification failed'
        );
        return;
      }
      setOtpStatus('success');
      router.replace('/dashboard');
    } catch {
      setError('Network error while verifying code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      const res = await fetch('/api/auth/signup/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to resend code');
        return;
      }
      setOtpCode('');
      setOtpStatus('idle');
      setCooldown(data.cooldown ?? 30);
      setInfo('A fresh 6-digit verification code has been sent.');
    } catch {
      setError('Network error while resending code.');
    } finally {
      setResending(false);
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

        {step === 'details' ? (
          <div key="details" className="animate-fade-in">
            <h1 className="mt-6 text-xl font-semibold tracking-tight text-white">
              Create your account
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Start sending verified OTPs with 500 free messages per month.
            </p>

            <div className="mt-6">
              <GoogleAuthButton label="Sign up with Google" />
            </div>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                or register with email OTP
              </span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label htmlFor="name" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Full name
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-field"
                  placeholder="Alex Rivera"
                />
              </div>

              <div>
                <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Work or personal email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                  placeholder="you@company.com"
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pr-10"
                    placeholder="Create a strong password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-3 gap-1.5" aria-hidden="true">
                  {[0, 1, 2].map((bar) => (
                    <div
                      key={bar}
                      className={`h-1 rounded-full transition-colors duration-200 ${
                        bar < passedCount
                          ? allChecksValid
                            ? 'bg-emerald-500'
                            : 'bg-brand-500'
                          : 'bg-white/10'
                      }`}
                    />
                  ))}
                </div>

                <ul className="mt-2.5 space-y-1">
                  {checks.map((c) => (
                    <li
                      key={c.label}
                      className={`flex items-center gap-1.5 text-xs transition-colors duration-150 ${
                        c.ok ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {c.ok ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-3 w-3" />}
                      {c.label}
                    </li>
                  ))}
                </ul>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 animate-fade-in"
                >
                  {error}
                </p>
              ) : null}

              <Button type="submit" loading={loading} size="lg" className="w-full">
                Send verification OTP
              </Button>
            </form>
          </div>
        ) : (
          <div key="otp" className="mt-6 space-y-5 animate-slide-up">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-brand-400">
                <MailCheck className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-white">
                  Verify your email
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Enter the 6-digit code sent to{' '}
                  <span className="font-mono text-slate-200">{email}</span>
                </p>
              </div>
            </div>

            <div className="flex justify-center py-1">
              <OTPInput
                length={6}
                type="numeric"
                value={otpCode}
                onChange={(val) => {
                  setOtpCode(val);
                  if (otpStatus === 'error') setOtpStatus('idle');
                }}
                onComplete={(val) => void handleVerifyOtp(val)}
                status={otpStatus}
                disabled={loading}
              />
            </div>

            {info ? (
              <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 animate-fade-in">
                {info}
              </p>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 animate-fade-in"
              >
                {error}
              </p>
            ) : null}

            <div className="space-y-2.5">
              <Button
                type="button"
                size="lg"
                loading={loading}
                disabled={otpCode.length !== 6}
                onClick={() => void handleVerifyOtp()}
                className="w-full"
              >
                Verify & create account
              </Button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('details');
                    setError(null);
                    setInfo(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 transition-colors hover:text-slate-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Edit email
                </button>

                <button
                  type="button"
                  disabled={cooldown > 0 || resending}
                  onClick={() => void handleResendOtp()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-400 transition-colors hover:text-brand-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="tabular-nums">
                    {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending...' : 'Resend code'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-brand-400 transition-colors hover:text-brand-300">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
