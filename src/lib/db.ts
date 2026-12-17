import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

const globalForPg = globalThis as unknown as { pgPool?: Pool; envLoaded?: boolean };

function loadLocalEnv() {
  if (globalForPg.envLoaded || typeof process.loadEnvFile !== 'function') return;
  globalForPg.envLoaded = true;
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.join(process.cwd(), filename);
    if (fs.existsSync(filePath)) {
      try {
        process.loadEnvFile(filePath);
      } catch {
        // Ignore malformed or unreadable local env files
      }
    }
  }
}

export function getPool(): Pool {
  loadLocalEnv();
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL environment variable is not set.');
  }

  if (!globalForPg.pgPool) {
    globalForPg.pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    });
  }

  return globalForPg.pgPool;
}

export interface Lead {
  id: number;
  company: string;
  contact_name: string | null;
  email: string | null;
  role_title: string;
  location: string | null;
  job_url: string | null;
  source: string | null;
  custom_hook: string | null;
  subject: string | null;
  body: string | null;
  match_score: number;
  matched_skills: string | null;
  status:
    | 'draft'
    | 'approved'
    | 'sent'
    | 'followup_sent'
    | 'replied'
    | 'interviewing'
    | 'skipped'
    | 'failed';
  sent_at: string | null;
  followup_at: string | null;
  replied_at: string | null;
  message_id: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}
