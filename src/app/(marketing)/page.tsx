import Link from 'next/link';
import { ArrowRight, Check, KeyRound, Mail, ShieldCheck, Terminal, Webhook } from 'lucide-react';

const SAMPLE_REQUEST = `curl -X POST https://your-domain.com/api/v1/otp/generate \
  -H "Authorization: Bearer $VERIFLOW_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "recipient": "user@domain.com",
    "channel": "email",
    "length": 6,
    "expiry": 300
  }'`;

const SAMPLE_RESPONSE = `{
  "success": true,
  "otp_id": "550e8400-e29b-41d4-a716-446655440000",
  "channel": "email",
  "expires_in": 300,
  "status": "sent"
}`;

const CAPABILITIES = [
  {
    icon: ShieldCheck,
    title: 'Cryptographic OTP Engine',
    description:
      'Codes generated with crypto.randomInt, stored only as per-request salted SHA-256 hashes, and verified in constant time with automatic 5-attempt lockout.',
  },
  {
    icon: KeyRound,
    title: 'Scoped Test & Live Keys',
    description:
      'Generate workspace-scoped API keys shown once at creation, backed by SHA-256 hashing, IP allowlists, instant revocation, and zero-downtime rotation.',
  },
  {
    icon: Mail,
    title: 'Email & SMS OTP Delivery',
    description:
      'Delivers via Gmail SMTP for email and TextBee Android gateway for SMS, backed by 30-second resend cooldowns and Upstash Redis sliding-window rate limits.',
  },
  {
    icon: Terminal,
    title: 'WebOTP & Input Detection SDK',
    description:
      'Drop-in JavaScript SDK under 8KB that auto-detects existing OTP inputs or mounts an accessible split-box input with paste distribution and WebOTP.',
  },
  {
    icon: Webhook,
    title: 'Signed Event Webhooks',
    description:
      'Subscribe to otp.sent, otp.verified, otp.failed, and otp.expired with HMAC-SHA256 signatures and 3-attempt exponential backoff retries.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-white/8 bg-[#090B10]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="group flex items-center gap-2.5 font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white transition-transform duration-150 group-hover:scale-105">
              VF
            </span>
            <span className="text-sm">VeriFlow</span>
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-brand-500 active:scale-[0.98]"
            >
              Get started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="bg-architectural-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
          />
          <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-20 sm:px-6 lg:pt-28">
            <div className="grid items-start gap-12 lg:grid-cols-12">
              <div className="lg:col-span-6 animate-slide-up">
                <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-brand-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  OTP Authentication Infrastructure
                </p>
                <h1 className="mt-5 text-4xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
                  Reliable one-time passwords without rebuilding auth from scratch.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400">
                  Create a workspace, generate a scoped API key, and integrate email and SMS OTP
                  generation, constant-time verification, rate limiting, and client auto-detection in minutes.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/signup"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-medium text-white shadow-sm transition-all duration-150 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-600/20 active:scale-[0.98]"
                  >
                    Create free workspace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center rounded-xl border border-white/12 bg-white/[0.03] px-5 text-sm font-medium text-slate-200 transition-all duration-150 hover:border-white/20 hover:bg-white/[0.06] active:scale-[0.98]"
                  >
                    Open dashboard
                  </Link>
                </div>

                <ul className="mt-8 grid gap-2.5 text-sm text-slate-400 sm:grid-cols-2">
                  {[
                    '500 free OTPs / month per workspace',
                    'Hashed OTPs & keys (never plaintext)',
                    'Email (SMTP) + SMS (TextBee) channels',
                    'Redis sliding-window rate limits',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-6 animate-slide-up" style={{ animationDelay: '75ms' }}>
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0F131D] shadow-2xl transition-colors duration-200 hover:border-white/15">
                  <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="ml-2 font-mono text-xs text-slate-400">
                        POST /api/v1/otp/generate
                      </span>
                    </div>
                    <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-400">
                      200 OK
                    </span>
                  </div>
                  <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-slate-200">
                    {SAMPLE_REQUEST}
                  </pre>
                  <div className="border-t border-white/8 bg-[#0B0E16] px-4 py-3.5">
                    <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-slate-500">
                      Response
                    </p>
                    <pre className="overflow-x-auto font-mono text-xs leading-6 text-emerald-300">
                      {SAMPLE_RESPONSE}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-white/8 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Built for production security by default
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Every security control required for transactional OTPs is enforced at the API layer.
            </p>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="rounded-2xl border border-white/8 bg-white/[0.02] p-6 transition-all duration-200 ease-smooth hover:-translate-y-0.5 hover:border-white/15 hover:bg-white/[0.035]"
                  >
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-brand-500/20 bg-brand-500/10 text-brand-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-white">{cap.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">
                      {cap.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/8 py-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 text-xs text-slate-500 sm:px-6">
          <span>VeriFlow OTP Platform</span>
          <div className="flex items-center gap-4">
            <Link href="/login" className="transition-colors hover:text-slate-300">
              Sign in
            </Link>
            <Link href="/signup" className="transition-colors hover:text-slate-300">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
