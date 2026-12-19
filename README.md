# VeriFlow

Production-ready, developer-first OTP authentication platform built on 100% free-tier infrastructure: Next.js 14 (App Router), TypeScript, Supabase PostgreSQL, Upstash Redis, Gmail SMTP (`nodemailer`), TextBee SMS Gateway, Google OAuth 2.0, and Google Gemini.

Zero dummy data, zero hardcoded credentials, and real end-to-end cryptography, rate limiting, customizable Gmail OTP email templates, registration OTP verification, Google Sign-In, webhooks, and client-side WebOTP SDK.

## Architecture

- **Framework:** Next.js 14 (App Router) + TypeScript + Tailwind CSS
- **Database:** PostgreSQL (`pg` pool — works with Supabase Session Pooler or any Postgres 14+)
- **Authentication:** 2-step Registration Email OTP + Google OAuth 2.0 Sign-In + bcrypt (cost 12) + `jose` HS256 HTTP-only JWT cookies
- **Rate Limiting:** Upstash Redis sliding-window rate limiter
- **Email Delivery & Templates:** Gmail SMTP via `nodemailer` with live per-workspace Gmail OTP template editor (`/dashboard/templates`)
- **SMS Delivery:** TextBee Android SMS Gateway (`POST /api/v1/gateway/send-sms`) with automatic WebOTP formatting on HTTPS
- **AI Assistant:** Google Gemini (`gemini-2.5-flash` via `GEMINI_API_KEY`) with streaming SSE responses
- **Security:** `crypto.randomInt()` CSPRNG OTPs, per-request salted SHA-256 OTP & API key storage, `crypto.timingSafeEqual`, HMAC-SHA256 webhook signing

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

Generate two separate secrets for `JWT_SECRET` and `OTP_SALT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Apply the PostgreSQL schema (or migration)

- **Fresh database:** Paste `db/schema.sql` into the Supabase SQL Editor and click **Run**.
- **Existing VeriFlow database:** Paste `db/migrations/002_google_auth_and_templates.sql` into the Supabase SQL Editor and click **Run**.

### 4. Configure Google OAuth (for "Continue with Google")

1. Open [Google Cloud Console -> Credentials](https://console.cloud.google.com/apis/credentials) -> **Create Credentials -> OAuth client ID (Web application)**.
2. Add Authorized redirect URIs:
   - `http://localhost:3000/api/auth/google/callback` (local)
   - `https://<your-vercel-domain>/api/auth/google/callback` (production)
3. Copy `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` into `.env.local` and Vercel Environment Variables.

### 5. Start development server

```bash
npm run dev
```

## Running Tests & Quality Gates

```bash
npm run typecheck
npm run lint
npm test
npm run vercel-build
```

## Deploying to Vercel

VeriFlow is pre-configured for Vercel Serverless (`vercel.json` pinned to `bom1` Mumbai, Node 20, `force-dynamic` API routes, serverless PostgreSQL pooling, `waitUntil` background webhooks, and clean SMTP socket closing).

1. Push the `veriflow` folder to a GitHub repository and import it into [Vercel](https://vercel.com/new).
2. Add your environment variables under **Project Settings -> Environment Variables**:
   - `DATABASE_URL` (**must use Supabase Session Pooler URI on port `5432`** for IPv4 compatibility—not `db.<ref>.supabase.co`)
   - `NEXT_PUBLIC_APP_URL` (your live `https://<project>.vercel.app` URL)
   - `JWT_SECRET` & `OTP_SALT_SECRET` (two separate 96-char hex strings)
   - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`
   - `GMAIL_USER` & `GMAIL_APP_PASSWORD`
   - `TEXTBEE_API_KEY` (and optional `TEXTBEE_SIM_SLOT`)
   - `GEMINI_API_KEY` (and optional `GEMINI_MODEL=gemini-2.5-flash`)
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`
3. Deploy and open `https://<your-app>.vercel.app/api/health` to confirm `database: "connected"` and every service shows `true` under `configured`.
