# VeriFlow — Technical Requirements Document (TRD)

> **Version:** 1.0
> **Companion to:** PRD.md
> **Stack Constraint:** 100% free-tier infrastructure

---

## Table of Contents

1. [System Architecture](#1-system-architecture)
2. [Technology Stack](#2-technology-stack)
3. [Database Schema](#3-database-schema)
4. [API Specification](#4-api-specification)
5. [Security Architecture](#5-security-architecture)
6. [SDK Design](#6-sdk-design)
7. [Project File Structure](#7-project-file-structure)
8. [Build → Test → Fix Pipeline](#8-build--test--fix-pipeline)
9. [Environment Variables](#9-environment-variables)

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     CLIENT LAYER                        │
│   Next.js Dashboard (React)  │  VeriFlow JS SDK (CDN)   │
└──────────────┬──────────────────────┬───────────────────┘
               │                      │
┌──────────────▼──────────────────────▼───────────────────┐
│           API LAYER (Next.js Route Handlers)            │
│  /api/v1/otp/*   /api/auth/*   /api/workspaces/*        │
│  /api/keys/*     /api/ai/*     /api/webhooks/*          │
│         ┌────────┴────────┐                             │
│    API Key Auth      JWT Session Auth                   │
└─────┬──────────┬──────────────┬──────────────┬──────────┘
      ▼          ▼              ▼              ▼
┌──────────┐ ┌────────┐  ┌───────────┐  ┌────────────┐
│ Supabase │ │Upstash │  │  Resend   │  │ Groq (AI)  │
│ Postgres │ │ Redis  │  │  (Email)  │  │ Llama 3.3  │
└──────────┘ └────────┘  └───────────┘  └────────────┘
```

---

## 2. Technology Stack

| Layer | Technology | Free Tier Limit |
|---|---|---|
| Framework | **Next.js 14** (App Router) + TypeScript | Free (OSS) |
| Styling | **Tailwind CSS** + custom glass utilities | Free |
| Database | **Supabase** (PostgreSQL) | 500MB |
| Cache / Rate-limit | **Upstash Redis** | 10k commands/day |
| Email | **Resend** | 100 emails/day |
| AI | **Groq API** (Llama-3.3-70B) | Free tier |
| Validation | **Zod** | Free |
| Auth | Custom JWT (`jose`) + `bcryptjs` | Free |
| Charts | **Recharts** | Free |
| Testing | **Vitest** + **Playwright** | Free |
| Hosting | **Vercel** | Hobby (free) |

---

## 3. Database Schema

```sql
-- USERS
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name VARCHAR(100),
  email_verified BOOLEAN DEFAULT FALSE,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- WORKSPACES
CREATE TABLE workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
  otp_length INT DEFAULT 6,
  otp_expiry_seconds INT DEFAULT 300,
  otp_type VARCHAR(20) DEFAULT 'numeric', -- numeric | alphanumeric
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- WORKSPACE MEMBERS
CREATE TABLE workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) DEFAULT 'developer', -- owner|admin|developer|viewer
  UNIQUE(workspace_id, user_id)
);

-- API KEYS (never store plaintext)
CREATE TABLE api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  label VARCHAR(100) NOT NULL,
  key_hash TEXT NOT NULL,            -- SHA-256 hash
  key_prefix VARCHAR(12) NOT NULL,   -- e.g. "vk_live_a1b2" for display
  mode VARCHAR(10) DEFAULT 'test',   -- test | live
  scopes TEXT[] DEFAULT '{otp:generate,otp:verify}',
  last_used_at TIMESTAMPTZ,
  revoked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- OTP REQUESTS (hashed codes only)
CREATE TABLE otp_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  api_key_id UUID REFERENCES api_keys(id),
  recipient VARCHAR(255) NOT NULL,      -- email (masked in UI)
  channel VARCHAR(20) DEFAULT 'email',
  code_hash TEXT NOT NULL,              -- SHA-256 + salt
  status VARCHAR(20) DEFAULT 'pending', -- pending|sent|verified|failed|expired
  attempts INT DEFAULT 0,
  max_attempts INT DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_otp_recipient ON otp_requests(recipient, created_at);
CREATE INDEX idx_otp_expiry ON otp_requests(expires_at);

-- WEBHOOKS
CREATE TABLE webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  events TEXT[] NOT NULL,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ACTIVITY / AUDIT LOGS
CREATE TABLE activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  action VARCHAR(100) NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 4. API Specification

### 4.1 Public OTP API

**Auth header:** `Authorization: Bearer vk_live_...`

#### `POST /api/v1/otp/generate`

```json
// Request
{
  "recipient": "user@example.com",
  "channel": "email",
  "length": 6,
  "expiry": 300,
  "metadata": {}
}

// Response 200
{
  "success": true,
  "otp_id": "otp_9f3k2j",
  "expires_in": 300,
  "status": "sent"
}

// Errors
// 429 → rate_limited
// 400 → invalid_recipient
// 401 → invalid_api_key
```

#### `POST /api/v1/otp/verify`

```json
// Request (by otp_id)
{ "otp_id": "otp_9f3k2j", "code": "482916" }

// OR (by recipient)
{ "recipient": "user@example.com", "code": "482916" }

// Response 200
{ "success": true, "verified": true }

// Response 400
{ "success": false, "error": "invalid_code", "attempts_remaining": 4 }
```

#### `POST /api/v1/otp/resend`

```json
// Request
{ "otp_id": "otp_9f3k2j" }
// New code generated & sent. Enforces 30s cooldown.
```

#### `GET /api/v1/otp/status/:otp_id`

```json
// Response 200
{ "success": true, "status": "verified", "created_at": "...", "verified_at": "..." }
```

### 4.2 Dashboard API (JWT session auth)

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/signup` | Create account |
| POST | `/api/auth/login` | Login → JWT |
| POST | `/api/auth/logout` | Invalidate session |
| POST | `/api/auth/forgot` | Password reset email |
| POST | `/api/auth/verify-email` | Confirm email token |
| GET/POST | `/api/workspaces` | List / create |
| PATCH/DELETE | `/api/workspaces/:id` | Update / delete |
| GET/POST | `/api/keys?workspace_id=` | List / generate keys |
| DELETE | `/api/keys/:id` | Revoke key |
| GET | `/api/analytics?workspace_id=&range=7d` | Usage stats |
| POST | `/api/ai/chat` | AI assistant (streaming) |
| GET/POST | `/api/webhooks` | Manage webhooks |

---

## 5. Security Architecture

1. **OTP storage** — SHA-256 hash + per-workspace salt. Verification uses timing-safe comparison (`crypto.timingSafeEqual`).
2. **OTP generation** — `crypto.randomInt()` (CSPRNG). **Never** `Math.random()`.
3. **API keys** — Generated via `crypto.randomBytes(24)`, stored as SHA-256 hash; only prefix stored in plaintext for identification.
4. **Rate limiting** (Upstash Redis, sliding window):
   - 5 OTP / recipient / hour
   - 100 OTP / API key / hour
   - 10 login attempts / 15 min
5. **Passwords** — bcrypt (cost factor 12).
6. **Headers** — CSP, HSTS, `X-Frame-Options: DENY`, CORS restricted to dashboard origin.
7. **Webhook signing** — `X-VeriFlow-Signature: HMAC-SHA256(payload, secret)`.
8. **Input validation** — Zod schemas on every endpoint.

---

## 6. SDK Design

**Package:** `@veriflow/sdk` — < 8kb gzipped

```javascript
import { VeriFlowOTP } from '@veriflow/sdk';

const vf = new VeriFlowOTP({
  apiUrl: 'https://veriflow.app/api/v1',
  publicKey: 'vk_pub_...',        // public SDK key
  autoDetect: true,               // find OTP inputs automatically
  webOTP: true,                   // WebOTP API on mobile
  onComplete: (code) => verify(code),
  onError: (err) => console.error(err),
  onResend: () => resendOTP()
});

vf.mount('#otp-container');  // renders glass OTP input
vf.listen();                 // starts WebOTP listener
```

**Detection logic — scans DOM for:**
- `input[autocomplete="one-time-code"]`
- `input[name*="otp"]`
- `input[id*="otp"]`
- `[data-veriflow-otp]`

Falls back to rendering its own split-box component if none found.

---

## 7. Project File Structure

```
veriflow/
├── package.json
├── next.config.js
├── tailwind.config.ts
├── .env.example
├── README.md
├── docs/
│   ├── PRD.md
│   ├── TRD.md
│   └── DESIGN.md
├── db/
│   └── schema.sql
├── src/
│   ├── app/
│   │   ├── (marketing)/page.tsx              ← Landing
│   │   ├── (auth)/login/page.tsx
│   │   ├── (auth)/signup/page.tsx
│   │   ├── (auth)/forgot-password/page.tsx
│   │   ├── (auth)/verify-email/page.tsx
│   │   ├── dashboard/
│   │   │   ├── layout.tsx                    ← sidebar + AI widget
│   │   │   ├── page.tsx                      ← Overview/analytics
│   │   │   ├── workspaces/page.tsx
│   │   │   ├── api-keys/page.tsx
│   │   │   ├── playground/page.tsx
│   │   │   ├── logs/page.tsx
│   │   │   ├── webhooks/page.tsx
│   │   │   ├── docs/page.tsx
│   │   │   └── settings/page.tsx
│   │   └── api/
│   │       ├── v1/otp/generate/route.ts
│   │       ├── v1/otp/verify/route.ts
│   │       ├── v1/otp/resend/route.ts
│   │       ├── v1/otp/status/[id]/route.ts
│   │       ├── auth/[...routes]/route.ts
│   │       ├── workspaces/route.ts
│   │       ├── keys/route.ts
│   │       ├── analytics/route.ts
│   │       ├── webhooks/route.ts
│   │       └── ai/chat/route.ts
│   ├── components/
│   │   ├── ui/            ← GlassCard, GlassButton, GlassInput, Modal, Toast
│   │   ├── otp/OTPInput.tsx
│   │   ├── ai/AIAssistant.tsx
│   │   ├── ai/AIChatMessage.tsx
│   │   ├── charts/UsageChart.tsx
│   │   └── layout/Sidebar.tsx, Topbar.tsx, WorkspaceSwitcher.tsx
│   ├── lib/
│   │   ├── otp.ts         ← generate/verify engine
│   │   ├── auth.ts        ← JWT + sessions
│   │   ├── apikey.ts      ← key gen/hash/validate
│   │   ├── ratelimit.ts
│   │   ├── db.ts
│   │   ├── email.ts       ← Resend templates
│   │   ├── ai.ts          ← Groq client + system prompts
│   │   └── validation.ts  ← Zod schemas
│   ├── middleware.ts      ← API key auth + rate limiting
│   └── styles/globals.css
├── sdk/
│   └── veriflow-sdk.ts    ← standalone client SDK
├── tests/
│   ├── unit/otp.test.ts
│   ├── unit/apikey.test.ts
│   ├── unit/auth.test.ts
│   ├── api/otp-flow.test.ts
│   └── e2e/golden-path.spec.ts
└── .github/workflows/ci.yml
```

---

## 8. Build → Test → Fix Pipeline

Every module follows this gate before proceeding:

```
BUILD module → RUN tests ──✅ PASS──→ next module
                    │
                    └──❌ FAIL──→ fix → re-test (max 3 loops)
```

| # | Module | Test Gate (must pass) |
|---|---|---|
| 1 | Auth | Signup/login/reset unit + API tests |
| 2 | OTP Engine | Generate → verify → expire → attempt-limit tests |
| 3 | API Keys | Hash/validate/revoke/scope tests |
| 4 | Rate Limiting | Redis sliding-window tests |
| 5 | Email Delivery | Mock Resend + template render test |
| 6 | Dashboard UI | Component render tests |
| 7 | SDK | JSDOM detection + WebOTP mock tests |
| 8 | AI Assistant | Prompt + streaming response test |
| 9 | **E2E Golden Path** | Playwright: signup → key → OTP → verify |
| 10 | Security audit | Plaintext OTP/key grep, header check |

**CI (GitHub Actions):** on every push → `vitest run` → `playwright test` → block merge on failure.

---

## 9. Environment Variables

```bash
# .env.example
DATABASE_URL=postgresql://...
NEXT_PUBLIC_APP_URL=http://localhost:3000
JWT_SECRET=your-64-char-secret
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
RESEND_API_KEY=re_...
GROQ_API_KEY=gsk_...
OTP_SALT_SECRET=...
```

---

*End of TRD*