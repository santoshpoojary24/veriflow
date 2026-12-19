'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

type Lang = 'curl' | 'javascript' | 'python' | 'php' | 'go';

export default function DocsPage() {
  const [lang, setLang] = useState<Lang>('javascript');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-veriflow-domain.com';

  const generateExamples: Record<Lang, string> = {
    curl: `curl -X POST ${origin}/api/v1/otp/generate \
  -H "Authorization: Bearer $VERIFLOW_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"recipient":"user@example.com","channel":"email","length":6,"expiry":300}'`,
    javascript: `const response = await fetch('${origin}/api/v1/otp/generate', {
  method: 'POST',
  headers: {
    'Authorization': \`Bearer \${process.env.VERIFLOW_API_KEY}\`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    recipient: 'user@example.com',
    channel: 'email',
    length: 6,
    expiry: 300,
  }),
});

const { otp_id, expires_in } = await response.json();`,
    python: `import os
import requests

res = requests.post(
    "${origin}/api/v1/otp/generate",
    headers={"Authorization": f"Bearer {os.environ['VERIFLOW_API_KEY']}"},
    json={"recipient": "user@example.com", "channel": "email", "length": 6, "expiry": 300},
    timeout=10,
)
res.raise_for_status()
data = res.json()`,
    php: `<?php
$ch = curl_init('${origin}/api/v1/otp/generate');
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    'Authorization: Bearer ' . getenv('VERIFLOW_API_KEY'),
    'Content-Type: application/json',
  ],
  CURLOPT_POSTFIELDS => json_encode([
    'recipient' => 'user@example.com',
    'channel' => 'email',
    'length' => 6,
    'expiry' => 300,
  ]),
]);
$result = json_decode(curl_exec($ch), true);`,
    go: `payload := strings.NewReader(\`{"recipient":"user@example.com","channel":"email","length":6,"expiry":300}\`)
req, _ := http.NewRequest("POST", "${origin}/api/v1/otp/generate", payload)
req.Header.Set("Authorization", "Bearer "+os.Getenv("VERIFLOW_API_KEY"))
req.Header.Set("Content-Type", "application/json")
resp, err := http.DefaultClient.Do(req)`,
  };

  const sdkSnippet = `<script src="${origin}/sdk/veriflow.js"></script>
<div id="otp-container"></div>
<script>
  const vf = new VeriFlowOTP({
    apiUrl: '${origin}/api/v1',
    length: 6,
    autoDetect: true,
    webOTP: true,
    onComplete: async (code) => {
      // Forward the code to your backend route that calls POST /api/v1/otp/verify
      await fetch('https://your-app.com/api/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
    },
  });
  vf.mount('#otp-container');
  vf.listen();
</script>`;

  const webhookVerifySnippet = `import crypto from 'crypto';

export function verifyVeriFlowSignature(rawBody: string, headerSig: string, secret: string): boolean {
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(headerSig), Buffer.from(expected));
}`;

  const copyBlock = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">API Documentation & Client SDK</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Authenticate server-side requests using <code className="font-mono">Authorization: Bearer $VERIFLOW_API_KEY</code>.
        </p>
      </div>

      <div className="surface-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-white/8">
          <span className="font-mono text-xs font-semibold">POST /api/v1/otp/generate</span>
          <div className="flex items-center gap-1">
            {(['curl', 'javascript', 'python', 'php', 'go'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  lang === l
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="relative">
          <button
            type="button"
            onClick={() => void copyBlock('gen', generateExamples[lang])}
            className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white/85 px-2.5 py-1 text-[11px] transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-slate-900/85 dark:hover:bg-white/10"
          >
            {copiedId === 'gen' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            {copiedId === 'gen' ? 'Copied' : 'Copy'}
          </button>
          <pre key={lang} className="overflow-x-auto p-5 font-mono text-xs leading-6 animate-fade-in">
            {generateExamples[lang]}
          </pre>
        </div>
      </div>

      <div className="surface-panel overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3 dark:border-white/8">
          <h2 className="text-sm font-semibold">Endpoint Reference</h2>
        </div>
        <div className="divide-y divide-slate-200/70 text-xs dark:divide-white/6">
          {[
            ['POST', '/api/v1/otp/generate', 'Generate CSPRNG OTP, hash with SHA-256, and deliver via Email (Gmail SMTP) or SMS (TextBee).'],
            ['POST', '/api/v1/otp/verify', 'Verify OTP by otp_id or recipient in constant time (max 5 attempts).'],
            ['POST', '/api/v1/otp/resend', 'Generate and resend a fresh code after a 30-second cooldown.'],
            ['GET', '/api/v1/otp/status/:id', 'Inspect current status, attempt count, and verification timestamp.'],
          ].map(([method, path, desc]) => (
            <div
              key={path}
              className="flex flex-col gap-1 px-5 py-3.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02] sm:flex-row sm:items-center sm:gap-4"
            >
              <span className="w-14 font-mono font-semibold text-brand-500">{method}</span>
              <code className="w-56 font-mono text-slate-900 dark:text-slate-100">{path}</code>
              <span className="text-slate-500 dark:text-slate-400">{desc}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="surface-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-white/8">
          <h2 className="text-sm font-semibold">Client-Side OTP Detection SDK (&lt; 8KB)</h2>
          <button
            type="button"
            onClick={() => void copyBlock('sdk', sdkSnippet)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100"
          >
            {copiedId === 'sdk' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedId === 'sdk' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre className="overflow-x-auto p-5 font-mono text-xs leading-6">{sdkSnippet}</pre>
      </div>

      <div className="surface-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-white/8">
          <h2 className="text-sm font-semibold">Verifying Webhook Signatures</h2>
          <button
            type="button"
            onClick={() => void copyBlock('wh', webhookVerifySnippet)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100"
          >
            {copiedId === 'wh' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedId === 'wh' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre className="overflow-x-auto p-5 font-mono text-xs leading-6">{webhookVerifySnippet}</pre>
      </div>
    </div>
  );
}
