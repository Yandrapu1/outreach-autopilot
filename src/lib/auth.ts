import crypto from 'crypto';
import { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'outreach_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSigningKey(): Buffer {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) {
    throw new Error('ADMIN_PASSWORD environment variable is not set.');
  }
  return crypto.createHmac('sha256', 'outreach-session-v1').update(secret).digest();
}

function signPayload(payload: string): string {
  return crypto.createHmac('sha256', getSigningKey()).update(payload).digest('hex');
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value).digest();
}

export function createSessionToken(): string {
  const expiresAt = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const payload = `admin:${expiresAt}`;
  const sig = signPayload(payload);
  return `${payload}:${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(':');
  if (parts.length !== 3) return false;

  const [role, expiresRaw, sig] = parts;
  const expiresAt = Number(expiresRaw);
  if (role !== 'admin' || !Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return false;
  }

  const expectedSig = signPayload(`${role}:${expiresRaw}`);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

export async function isAuthenticated(): Promise<boolean> {
  // Allow local development without forcing login if ADMIN_PASSWORD is unset locally
  if (!process.env.ADMIN_PASSWORD && process.env.NODE_ENV !== 'production') {
    return true;
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function verifyPasswordInput(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  // Hash both values so timingSafeEqual compares fixed 32-byte digests
  return crypto.timingSafeEqual(sha256(password), sha256(expected));
}

export { SESSION_MAX_AGE_SECONDS };
