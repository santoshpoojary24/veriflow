# VeriFlow — Product Requirements Document (PRD)

> **Version:** 1.0
> **Status:** Approved for Development
> **Last Updated:** 2025

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Problem Statement](#2-problem-statement)
3. [Product Vision](#3-product-vision)
4. [Goals & Objectives](#4-goals--objectives)
5. [Target Users & Personas](#5-target-users--personas)
6. [Product Scope](#6-product-scope)
7. [Functional Requirements](#7-functional-requirements)
8. [Non-Functional Requirements](#8-non-functional-requirements)
9. [User Flows](#9-user-flows)
10. [Success Metrics](#10-success-metrics)
11. [Release Phases](#11-release-phases)

---

## 1. Executive Summary

VeriFlow is a **free, developer-first OTP (One-Time Password) authentication platform** — similar to Brevo's transactional model, but focused purely on OTP generation, delivery, verification, and auto-detection.

Users sign up, create a workspace, receive API keys, and integrate OTP flows into their own applications within minutes using our REST API and JavaScript SDK. A built-in AI assistant guides users through setup, integration, and debugging.

**Core capabilities:**
- 🔐 OTP Generation & Verification via REST API
- 📧 Email-based OTP delivery
- 🔍 Automatic OTP input detection (JS SDK + WebOTP)
- 📊 Analytics dashboard
- 🤖 AI integration assistant

---

## 2. Problem Statement

- Developers waste hours building secure OTP systems from scratch (generation, expiry, rate-limiting, delivery, verification).
- Existing solutions (Twilio Verify, Firebase) become expensive quickly or lock users into ecosystems.
- OTP input UX is inconsistent — no auto-detection, poor mobile experience.
- No free tool offers **generation + authentication + detection + analytics** in one place.

---

## 3. Product Vision

> "Integrate bulletproof OTP authentication into any app in under 5 minutes — free, beautiful, and AI-assisted."

---

## 4. Goals & Objectives

| Goal | Success Metric |
|---|---|
| Fast integration | < 5 min from signup → first verified OTP |
| Developer-friendly | Working copy-paste code for 5+ languages |
| High deliverability | > 95% OTP delivery success |
| Free tier generosity | 500 free OTPs/month per workspace |
| AI-assisted onboarding | 80% of setup completed without reading docs |

---

## 5. Target Users & Personas

### Persona 1 — Indie Dev Arjun
Building a side project. Needs free email verification, wants copy-paste code, zero DevOps.

### Persona 2 — Startup CTO Priya
Needs reliable OTP with analytics, team workspaces, webhooks, and a scalable API.

### Persona 3 — Student / No-code Learner Sam
Needs the AI assistant to explain everything step-by-step and generate working code.

---

## 6. Product Scope

### ✅ In Scope (v1.0)

- User authentication (signup, login, email verification, password reset)
- Workspace creation & management
- API key generation (test + live modes)
- OTP generation, verification, resend via REST API
- Email delivery channel
- OTP auto-detection JavaScript SDK + prebuilt input UI
- Dashboard with analytics
- AI Assistant (chat widget)
- API documentation + interactive playground
- Webhooks
- Rate limiting & security controls

### ❌ Out of Scope (v1.0)

- SMS delivery (requires paid carriers — planned v1.1 via user-provided Twilio credentials)
- Voice call OTP
- Paid plans / billing
- Native mobile SDKs (iOS/Android)

---

## 7. Functional Requirements

### FR-1: Authentication System

| ID | Requirement | Priority |
|---|---|---|
| FR-1.1 | Signup with email + password (min 8 chars, 1 number, 1 special char) | P0 |
| FR-1.2 | Email verification via magic link | P0 |
| FR-1.3 | Login with JWT session (7-day refresh token) | P0 |
| FR-1.4 | Forgot/reset password flow | P0 |
| FR-1.5 | Google OAuth login | P1 |
| FR-1.6 | Account deletion | P1 |

### FR-2: Workspace Management

| ID | Requirement | Priority |
|---|---|---|
| FR-2.1 | Create workspace (name, auto-generated slug) | P0 |
| FR-2.2 | Multiple workspaces per user + easy switcher | P0 |
| FR-2.3 | Invite members via email with roles: Owner / Admin / Developer / Viewer | P1 |
| FR-2.4 | Rename/delete workspace (Owner only) | P1 |
| FR-2.5 | Workspace-level usage overview | P0 |

### FR-3: API Key Management

| ID | Requirement | Priority |
|---|---|---|
| FR-3.1 | Generate keys in **test mode** (`vk_test_...`) and **live mode** (`vk_live_...`) | P0 |
| FR-3.2 | Full key shown **once** on creation (hashed in DB), with copy button | P0 |
| FR-3.3 | Custom key labels (e.g., "Production Server") | P0 |
| FR-3.4 | Revoke/rotate keys | P0 |
| FR-3.5 | Scopes: `otp:generate`, `otp:verify`, `analytics:read` | P1 |
| FR-3.6 | Last-used timestamp + IP whitelist | P1 |

### FR-4: OTP Engine (Core)

| ID | Requirement | Priority |
|---|---|---|
| FR-4.1 | Generate OTP: configurable length (4–8), type (numeric/alphanumeric) | P0 |
| FR-4.2 | Configurable expiry: 30s – 10min (default 5 min) | P0 |
| FR-4.3 | Verify OTP endpoint (constant-time comparison) | P0 |
| FR-4.4 | Max 5 verification attempts → auto-invalidate | P0 |
| FR-4.5 | Resend OTP with 30s cooldown | P0 |
| FR-4.6 | Rate limit: 5 OTPs per recipient/hour, 100/hour per API key | P0 |
| FR-4.7 | OTPs stored **hashed** (SHA-256 + salt), never plaintext | P0 |
| FR-4.8 | Delivery channel: Email (v1.0) | P0 |
| FR-4.9 | Idempotency key support on generate | P1 |

### FR-5: OTP Detection SDK (Client-Side)

| ID | Requirement | Priority |
|---|---|---|
| FR-5.1 | Lightweight JS SDK (< 8kb gzipped) via CDN/npm | P0 |
| FR-5.2 | Auto-detect OTP input fields on any page | P0 |
| FR-5.3 | **WebOTP API** integration (auto-read SMS on Android/Chrome) | P0 |
| FR-5.4 | Prebuilt split-box OTP input component (glass-styled) | P0 |
| FR-5.5 | Auto-advance, backspace navigation, paste-distribution across boxes | P0 |
| FR-5.6 | Auto-submit on final digit | P1 |
| FR-5.7 | Callbacks: `onComplete`, `onError`, `onResend` | P0 |

### FR-6: Dashboard & Analytics

| ID | Requirement | Priority |
|---|---|---|
| FR-6.1 | Stat cards: OTPs sent, verified, failed, success rate | P0 |
| FR-6.2 | 7/30-day line chart of volume | P0 |
| FR-6.3 | Recent activity table (status, masked recipient, latency) | P0 |
| FR-6.4 | Delivery status tracking per OTP | P1 |
| FR-6.5 | Export logs as CSV | P2 |

### FR-7: AI Assistant 🤖

| ID | Requirement | Priority |
|---|---|---|
| FR-7.1 | Floating glass chat widget on every dashboard page | P0 |
| FR-7.2 | Guided onboarding ("Create your first OTP flow" walkthrough) | P0 |
| FR-7.3 | **Integration code generator** — user describes stack, AI outputs working code | P0 |
| FR-7.4 | Error debugging — paste an error, AI explains + fixes | P0 |
| FR-7.5 | Docs Q&A (RAG over documentation) | P1 |
| FR-7.6 | Quick action chips: "Generate API key guide", "Test my key", "Why is my OTP failing?" | P0 |
| FR-7.7 | Context-aware: knows current page and workspace state | P1 |

### FR-8: Developer Experience

| ID | Requirement | Priority |
|---|---|---|
| FR-8.1 | Docs page with copy-paste snippets (cURL, JS, Python, PHP, Go) | P0 |
| FR-8.2 | In-dashboard API Playground (test generate/verify without code) | P0 |
| FR-8.3 | Webhooks: `otp.sent`, `otp.verified`, `otp.failed`, `otp.expired` | P1 |
| FR-8.4 | Webhook signing secret + retry (3 attempts, exponential backoff) | P1 |

---

## 8. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Performance** | API response < 200ms (p95); dashboard load < 2s |
| **Availability** | 99.5% uptime |
| **Security** | HTTPS only, bcrypt passwords, hashed OTPs/keys, CORS lockdown, CSP headers |
| **Scalability** | Stateless API; Redis for rate limits and OTP cache |
| **Accessibility** | WCAG 2.1 AA compliant, keyboard-navigable OTP inputs |
| **Compatibility** | Chrome, Firefox, Safari, Edge + mobile browsers |

---

## 9. User Flows

### Flow 1: First OTP in 5 Minutes (Golden Path)

```
Landing → Signup → Verify Email → Create Workspace
→ Onboarding (AI Assistant offers guided tour)
→ Generate API Key (shown once, copied)
→ Playground: Send test OTP to own email
→ Enter OTP in demo input → ✅ Verified!
→ AI: "Here's your integration code" → Copy snippet
```

### Flow 2: Developer Integration

```
Docs → Copy snippet → Add API key
→ POST /otp/generate → User receives email
→ SDK auto-detects input → WebOTP auto-fills (mobile)
→ POST /otp/verify → ✅ success
```

### Flow 3: Team Collaboration

```
Owner → Workspace Settings → Invite member (email)
→ Member accepts → Role-based access (Developer/Viewer)
→ Shared analytics & logs
```

---

## 10. Success Metrics (KPIs)

- **Time-to-first-OTP:** < 5 minutes
- **OTP verification success rate:** > 95%
- **API error rate:** < 0.5%
- **AI assistant resolution rate:** > 70% (no docs needed)
- **Weekly active workspaces** (growth metric)

---

## 11. Release Phases

| Phase | Timeline | Scope | Test Gate |
|---|---|---|---|
| **P1** | Week 1–2 | Auth + Workspaces + API Keys | All auth tests pass |
| **P2** | Week 3 | OTP Engine + Email delivery | OTP lifecycle tests pass |
| **P3** | Week 4 | Dashboard + SDK + Playground | E2E golden path passes |
| **P4** | Week 5 | AI Assistant + Docs + Webhooks | Full regression suite |

---

*End of PRD*