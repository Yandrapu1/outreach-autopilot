import { NextResponse } from 'next/server';
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifyPasswordInput,
} from '@/lib/auth';
import { getPool } from '@/lib/db';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function getClientKey(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  return (forwarded ? forwarded.split(',')[0].trim() : realIp?.trim()) || 'local';
}

async function ensureRateLimitTable() {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS login_attempts (
      ip TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      reset_at TIMESTAMPTZ NOT NULL
    )
  `);
}

export async function POST(req: Request) {
  const clientKey = getClientKey(req);

  try {
    const pool = getPool();
    await ensureRateLimitTable();

    const rateRes = await pool.query<{ attempts: number; reset_at: string }>(
      'SELECT attempts, reset_at FROM login_attempts WHERE ip = $1',
      [clientKey]
    );
    const existing = rateRes.rows[0];
    const now = Date.now();

    if (
      existing &&
      now < new Date(existing.reset_at).getTime() &&
      existing.attempts >= MAX_ATTEMPTS
    ) {
      return NextResponse.json(
        { error: 'Too many failed attempts. Try again in 15 minutes.' },
        { status: 429 }
      );
    }

    const body = (await req.json()) as { password?: string };
    if (!body.password || !verifyPasswordInput(body.password)) {
      const nextReset = new Date(now + WINDOW_MS).toISOString();
      await pool.query(
        `INSERT INTO login_attempts (ip, attempts, reset_at)
         VALUES ($1, 1, $2)
         ON CONFLICT (ip) DO UPDATE SET
           attempts = CASE
             WHEN login_attempts.reset_at <= NOW() THEN 1
             ELSE login_attempts.attempts + 1
           END,
           reset_at = CASE
             WHEN login_attempts.reset_at <= NOW() THEN EXCLUDED.reset_at
             ELSE login_attempts.reset_at
           END`,
        [clientKey, nextReset]
      );
      return NextResponse.json({ error: 'Invalid password' }, { status: 401 });
    }

    await pool.query('DELETE FROM login_attempts WHERE ip = $1', [clientKey]);

    const token = createSessionToken();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return res;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
