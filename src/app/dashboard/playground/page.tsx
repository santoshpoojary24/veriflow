'use client';

import React, { useEffect, useState } from 'react';
import { Copy, Check, Send, RotateCcw, Mail, Smartphone } from 'lucide-react';
import { OTPInput } from '@/components/otp/OTPInput';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

export default function PlaygroundPage() {
  const { activeWorkspace } = useWorkspace();
  const { notify } = useToast();

  const [apiKey, setApiKey] = useState('');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [recipient, setRecipient] = useState('');
  const [length, setLength] = useState(6);
  const [expiry, setExpiry] = useState(300);
  const [type, setType] = useState<'numeric' | 'alphanumeric'>('numeric');

  const [otpId, setOtpId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [verifyStatus, setVerifyStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [cooldown, setCooldown] = useState(0);

  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [lastResponse, setLastResponse] = useState<{ status: number; body: unknown } | null>(null);
  const [snippetTab, setSnippetTab] = useState<'curl' | 'js' | 'python'>('curl');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (activeWorkspace) {
      setLength(activeWorkspace.otp_length);
      setExpiry(activeWorkspace.otp_expiry_seconds);
      setType(activeWorkspace.otp_type);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      notify('Paste a valid workspace API key from the API Keys page first.', 'error');
      return;
    }
    setSending(true);
    setVerifyStatus('idle');
    setCode('');
    try {
      const res = await fetch('/api/v1/otp/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({ recipient, channel, length, expiry, type }),
      });
      const body = await res.json();
      setLastResponse({ status: res.status, body });
      if (res.ok && body.otp_id) {
        setOtpId(body.otp_id);
        setCooldown(30);
        notify(
          channel === 'sms'
            ? 'OTP queued via TextBee SMS. Check your phone and enter the code below.'
            : 'OTP emailed via Gmail SMTP. Check your inbox and enter the code below.',
          'success'
        );
      } else {
        notify(body.error || 'OTP generation failed', 'error');
      }
    } catch {
      notify('Network error while calling /api/v1/otp/generate', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async (submittedCode?: string) => {
    const candidate = submittedCode ?? code;
    if (!otpId || candidate.length < length || !apiKey.trim()) return;
    setVerifying(true);
    try {
      const res = await fetch('/api/v1/otp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({ otp_id: otpId, code: candidate }),
      });
      const body = await res.json();
      setLastResponse({ status: res.status, body });
      if (res.ok && body.verified) {
        setVerifyStatus('success');
        notify('OTP verified successfully.', 'success');
      } else {
        setVerifyStatus('error');
        notify(
          body.attempts_remaining !== undefined
            ? `Invalid code (${body.attempts_remaining} attempts remaining)`
            : body.error || 'Verification failed',
          'error'
        );
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!otpId || cooldown > 0 || !apiKey.trim()) return;
    const res = await fetch('/api/v1/otp/resend', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({ otp_id: otpId }),
    });
    const body = await res.json();
    setLastResponse({ status: res.status, body });
    if (res.ok) {
      setCooldown(30);
      setCode('');
      setVerifyStatus('idle');
      notify(
        channel === 'sms' ? 'A new OTP SMS has been queued.' : 'A new OTP email has been sent.',
        'success'
      );
    } else {
      notify(body.error || 'Unable to resend OTP', 'error');
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com';
  const exampleRecipient =
    recipient || (channel === 'sms' ? '+919876543210' : 'user@example.com');

  const snippets: Record<'curl' | 'js' | 'python', string> = {
    curl: `curl -X POST ${origin}/api/v1/otp/generate \
  -H "Authorization: Bearer $VERIFLOW_API_KEY" \
  -H "Content-Type: application/json" \
  -d '${JSON.stringify({ recipient: exampleRecipient, channel, length, expiry, type })}'`,
    js: `const res = await fetch('${origin}/api/v1/otp/generate', {
  method: 'POST',
  headers: {
    'Authorization': \`Bearer \${process.env.VERIFLOW_API_KEY}\`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    recipient: '${exampleRecipient}',
    channel: '${channel}',
    length: ${length},
    expiry: ${expiry},
    type: '${type}',
  }),
});
const data = await res.json();`,
    python: `import os, requests

res = requests.post(
    "${origin}/api/v1/otp/generate",
    headers={"Authorization": f"Bearer {os.environ['VERIFLOW_API_KEY']}"},
    json={
        "recipient": "${exampleRecipient}",
        "channel": "${channel}",
        "length": ${length},
        "expiry": ${expiry},
        "type": "${type}",
    },
    timeout=10,
)
print(res.json())`,
  };

  const copySnippet = async () => {
    await navigator.clipboard.writeText(snippets[snippetTab]);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">API Playground</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Execute real Email (Gmail SMTP) or SMS (TextBee) OTP requests against your live endpoints.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-6">
          <form onSubmit={handleGenerate} className="surface-panel space-y-4 p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500/15 font-mono text-xs font-semibold text-brand-600 dark:text-brand-400">
                1
              </span>
              <h2 className="text-sm font-semibold">Generate & Deliver OTP</h2>
            </div>

            <div>
              <label htmlFor="pg-key" className="mb-1.5 block text-xs font-medium">
                Workspace API Key (held in memory only)
              </label>
              <input
                id="pg-key"
                type="password"
                required
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste your vk_test_... or vk_live_... key"
                className="input-field font-mono text-xs"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium">Delivery channel</span>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100/60 p-1 dark:border-white/10 dark:bg-white/[0.025]">
                {(['email', 'sms'] as const).map((ch) => {
                  const Icon = ch === 'email' ? Mail : Smartphone;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => {
                        setChannel(ch);
                        setRecipient('');
                      }}
                      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150 ${
                        channel === ch
                          ? 'bg-white text-brand-600 shadow-sm dark:bg-[#161C2C] dark:text-brand-300'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{ch === 'email' ? 'Email (SMTP)' : 'SMS (TextBee)'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="pg-recipient" className="mb-1.5 block text-xs font-medium">
                {channel === 'sms' ? 'Recipient phone (E.164)' : 'Recipient email'}
              </label>
              <input
                id="pg-recipient"
                type={channel === 'sms' ? 'tel' : 'email'}
                required
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder={channel === 'sms' ? '+919876543210' : 'you@yourdomain.com'}
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="pg-len" className="mb-1 block text-xs font-medium">
                  Length
                </label>
                <input
                  id="pg-len"
                  type="number"
                  min={4}
                  max={8}
                  value={length}
                  onChange={(e) => setLength(Number(e.target.value))}
                  className="input-field font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="pg-exp" className="mb-1 block text-xs font-medium">
                  Expiry (s)
                </label>
                <input
                  id="pg-exp"
                  type="number"
                  min={30}
                  max={600}
                  value={expiry}
                  onChange={(e) => setExpiry(Number(e.target.value))}
                  className="input-field font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="pg-type" className="mb-1 block text-xs font-medium">
                  Format
                </label>
                <select
                  id="pg-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as 'numeric' | 'alphanumeric')}
                  className="input-field"
                >
                  <option value="numeric">Numeric</option>
                  <option value="alphanumeric">Alphanumeric</option>
                </select>
              </div>
            </div>

            <Button type="submit" loading={sending} className="w-full">
              <Send className="h-3.5 w-3.5" />
              {channel === 'sms' ? 'Send Real OTP SMS' : 'Send Real OTP Email'}
            </Button>
          </form>

          <div className="surface-panel space-y-4 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500/15 font-mono text-xs font-semibold text-brand-600 dark:text-brand-400">
                  2
                </span>
                <h2 className="text-sm font-semibold">Verify Code</h2>
              </div>
              {otpId ? (
                <Badge dot tone={verifyStatus === 'success' ? 'success' : 'brand'}>
                  {verifyStatus === 'success' ? 'Verified' : 'Awaiting code'}
                </Badge>
              ) : null}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {otpId
                ? `Enter the ${length}-character code sent to ${recipient}.`
                : 'Send an OTP above to enable live verification.'}
            </p>

            <OTPInput
              length={length}
              type={type}
              value={code}
              onChange={(v) => {
                setCode(v);
                if (verifyStatus === 'error') setVerifyStatus('idle');
              }}
              onComplete={(val) => void handleVerify(val)}
              status={verifyStatus}
              disabled={!otpId || verifying}
            />

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                loading={verifying}
                disabled={!otpId || code.length < length}
                onClick={() => void handleVerify()}
              >
                Verify OTP
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={!otpId || cooldown > 0}
                onClick={() => void handleResend()}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="tabular-nums">
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend'}
                </span>
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="surface-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-white/8">
              <div className="flex items-center gap-1">
                {(['curl', 'js', 'python'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSnippetTab(tab)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium uppercase transition-colors ${
                      snippetTab === tab
                        ? 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void copySnippet()}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre
              key={`${snippetTab}-${channel}`}
              className="overflow-x-auto p-4 font-mono text-xs leading-6 text-slate-700 animate-fade-in dark:text-slate-200"
            >
              {snippets[snippetTab]}
            </pre>
          </div>

          <div className="surface-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-white/8">
              <span className="text-xs font-semibold">Live API Response</span>
              {lastResponse ? (
                <Badge dot tone={lastResponse.status < 300 ? 'success' : 'error'}>
                  HTTP {lastResponse.status}
                </Badge>
              ) : null}
            </div>
            <pre className="min-h-[180px] overflow-x-auto p-4 font-mono text-xs leading-6 text-slate-700 dark:text-slate-200">
              {lastResponse
                ? JSON.stringify(lastResponse.body, null, 2)
                : '// Execute a request to inspect the raw JSON response.'}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
