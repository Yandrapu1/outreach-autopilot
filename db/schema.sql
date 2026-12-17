-- Outreach Autopilot PostgreSQL Schema (Neon-compatible)

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  company TEXT NOT NULL,
  contact_name TEXT,
  email TEXT,
  role_title TEXT NOT NULL,
  location TEXT DEFAULT 'Hyderabad',
  job_url TEXT,
  source TEXT DEFAULT 'Manual',
  custom_hook TEXT,
  subject TEXT,
  body TEXT,
  match_score INTEGER NOT NULL DEFAULT 0,
  matched_skills TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'approved', 'sent', 'followup_sent', 'replied', 'interviewing', 'skipped', 'failed')),
  sent_at TIMESTAMPTZ,
  followup_at TIMESTAMPTZ,
  replied_at TIMESTAMPTZ,
  message_id TEXT,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe migrations for existing Neon databases
ALTER TABLE leads ADD COLUMN IF NOT EXISTS match_score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS matched_skills TEXT;

-- Prevent duplicate outreach to the same email or same job posting URL
CREATE UNIQUE INDEX IF NOT EXISTS leads_unique_email_idx
  ON leads (LOWER(email))
  WHERE email IS NOT NULL AND email <> '';

CREATE UNIQUE INDEX IF NOT EXISTS leads_unique_job_url_idx
  ON leads (job_url)
  WHERE job_url IS NOT NULL AND job_url <> '';

CREATE INDEX IF NOT EXISTS leads_status_idx ON leads (status);
CREATE INDEX IF NOT EXISTS leads_sent_at_idx ON leads (sent_at);

CREATE TABLE IF NOT EXISTS companies (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  ats_type TEXT NOT NULL CHECK (ats_type IN ('greenhouse', 'lever', 'ashby', 'smartrecruiters', 'workday')),
  ats_token TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_polled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (ats_type, ats_token)
);

ALTER TABLE companies ADD COLUMN IF NOT EXISTS last_polled_at TIMESTAMPTZ;
ALTER TABLE companies DROP CONSTRAINT IF EXISTS companies_ats_type_check;
ALTER TABLE companies ADD CONSTRAINT companies_ats_type_check
  CHECK (ats_type IN ('greenhouse', 'lever', 'ashby', 'smartrecruiters', 'workday'));

CREATE TABLE IF NOT EXISTS email_logs (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  recipient TEXT,
  subject TEXT,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS email_logs_lead_id_idx ON email_logs (lead_id);

CREATE TABLE IF NOT EXISTS login_attempts (
  ip TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  reset_at TIMESTAMPTZ NOT NULL
);
