-- VeriFlow Production PostgreSQL Schema
-- Compatible with Supabase PostgreSQL 15+ and standard PostgreSQL 14+

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- USERS
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT,
  google_id VARCHAR(255) UNIQUE,
  auth_provider VARCHAR(20) NOT NULL DEFAULT 'email' CHECK (auth_provider IN ('email', 'google', 'both')),
  name VARCHAR(100),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL;

-- REGISTRATION OTPS (Pending email signups awaiting 6-digit OTP confirmation)
CREATE TABLE IF NOT EXISTS registration_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  password_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  code_salt TEXT NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_registration_otps_expiry ON registration_otps(expires_at);

-- AUTH TOKENS (Email verification magic links & password reset tokens; hashed only)
CREATE TABLE IF NOT EXISTS auth_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  type VARCHAR(30) NOT NULL CHECK (type IN ('verify_email', 'reset_password')),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_user ON auth_tokens(user_id, type);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_expiry ON auth_tokens(expires_at);

-- WORKSPACES
CREATE TABLE IF NOT EXISTS workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  otp_length INT NOT NULL DEFAULT 6 CHECK (otp_length BETWEEN 4 AND 8),
  otp_expiry_seconds INT NOT NULL DEFAULT 300 CHECK (otp_expiry_seconds BETWEEN 30 AND 600),
  otp_type VARCHAR(20) NOT NULL DEFAULT 'numeric' CHECK (otp_type IN ('numeric', 'alphanumeric')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- WORKSPACE MEMBERS
CREATE TABLE IF NOT EXISTS workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  invited_email VARCHAR(255),
  role VARCHAR(20) NOT NULL DEFAULT 'developer' CHECK (role IN ('owner', 'admin', 'developer', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_workspace_members_ws ON workspace_members(workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON workspace_members(user_id);

-- EMAIL TEMPLATES (Customizable Gmail OTP email design per workspace)
CREATE TABLE IF NOT EXISTS email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID UNIQUE NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  preset_id VARCHAR(32) NOT NULL DEFAULT 'obsidian-dark',
  sender_name VARCHAR(80) NOT NULL DEFAULT 'VeriFlow',
  subject VARCHAR(160) NOT NULL DEFAULT '{{code}} is your {{workspace}} verification code',
  logo_url TEXT NOT NULL DEFAULT '',
  badge_text VARCHAR(60) NOT NULL DEFAULT '{{workspace}}',
  headline VARCHAR(120) NOT NULL DEFAULT 'Your verification code',
  body_text TEXT NOT NULL DEFAULT 'Enter the one-time code below to continue. This code expires in {{expiry_minutes}} minutes.',
  footer_text TEXT NOT NULL DEFAULT 'If you did not request this code, you can safely ignore this email. Never share your verification code with anyone.',
  accent_color VARCHAR(7) NOT NULL DEFAULT '#6366F1',
  background_color VARCHAR(7) NOT NULL DEFAULT '#0A0D14',
  card_color VARCHAR(7) NOT NULL DEFAULT '#111520',
  text_color VARCHAR(7) NOT NULL DEFAULT '#F1F5F9',
  code_bg_color VARCHAR(7) NOT NULL DEFAULT '#0A0D14',
  code_text_color VARCHAR(7) NOT NULL DEFAULT '#F8FAFC',
  border_radius INT NOT NULL DEFAULT 12 CHECK (border_radius BETWEEN 0 AND 24),
  show_expiry_badge BOOLEAN NOT NULL DEFAULT TRUE,
  show_security_tip BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- API KEYS (never store plaintext keys)
CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  label VARCHAR(100) NOT NULL,
  key_hash TEXT UNIQUE NOT NULL,
  key_prefix VARCHAR(16) NOT NULL,
  mode VARCHAR(10) NOT NULL DEFAULT 'test' CHECK (mode IN ('test', 'live')),
  scopes TEXT[] NOT NULL DEFAULT ARRAY['otp:generate', 'otp:verify'],
  ip_whitelist TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  last_used_at TIMESTAMPTZ,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_api_keys_ws ON api_keys(workspace_id);

-- OTP REQUESTS (salted SHA-256 hashed codes only)
CREATE TABLE IF NOT EXISTS otp_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  api_key_id UUID REFERENCES api_keys(id) ON DELETE SET NULL,
  recipient VARCHAR(255) NOT NULL,
  channel VARCHAR(20) NOT NULL DEFAULT 'email',
  code_hash TEXT NOT NULL,
  code_salt TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'verified', 'failed', 'expired')),
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  idempotency_key VARCHAR(128),
  latency_ms INT,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  expires_at TIMESTAMPTZ NOT NULL,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  ip_address INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_otp_ws_created ON otp_requests(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_otp_recipient ON otp_requests(workspace_id, recipient, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_otp_expiry ON otp_requests(expires_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_otp_idempotency
  ON otp_requests(workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- WEBHOOKS
CREATE TABLE IF NOT EXISTS webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  events TEXT[] NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_webhooks_ws ON webhooks(workspace_id);

-- WEBHOOK DELIVERIES
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id UUID NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  event VARCHAR(50) NOT NULL,
  payload JSONB NOT NULL,
  status_code INT,
  attempts INT NOT NULL DEFAULT 1,
  success BOOLEAN NOT NULL DEFAULT FALSE,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_wh ON webhook_deliveries(webhook_id, created_at DESC);

-- ACTIVITY / AUDIT LOGS
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  action VARCHAR(100) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_activity_logs_ws ON activity_logs(workspace_id, created_at DESC);
