-- Idempotent migration for existing VeriFlow Supabase databases
-- Run this once in Supabase SQL Editor if you already applied db/schema.sql earlier.

ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255) UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(20) NOT NULL DEFAULT 'email';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_auth_provider_check'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_auth_provider_check
      CHECK (auth_provider IN ('email', 'google', 'both'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL;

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
