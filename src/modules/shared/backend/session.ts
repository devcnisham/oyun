import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { sessionSecret } from '@/modules/shared/backend/env';

export type Role = 'admin' | 'partner';

export const ROLES: Role[] = ['admin', 'partner'];

const SESSION_MAX_AGE = 60 * 60 * 8; // 8 hours

export function sessionCookieName(role: Role) {
  return `sa_${role}_session`;
}

function sign(data: string, secret: string) {
  return createHmac('sha256', secret).update(data).digest('base64url');
}

export function safeEqual(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

const revokedTokens = new Set<string>();
let adminRevokedBeforeTimestamp = 0;

export function revokeSession(token: string) {
  if (token) revokedTokens.add(token);
}

/** @public Revokes every admin session issued before now; kept as API for the admin security screen (no caller yet). */
export function revokeAllAdminSessions() {
  adminRevokedBeforeTimestamp = Math.floor(Date.now() / 1000);
}

export function isSessionRevoked(token: string, expiresAt: number): boolean {
  if (revokedTokens.has(token)) return true;
  if (adminRevokedBeforeTimestamp > 0) {
    const issuedAt = expiresAt - SESSION_MAX_AGE;
    if (issuedAt < adminRevokedBeforeTimestamp) return true;
  }
  return false;
}

/*
 * Token format: <role>.<subject>.<expiresAt>.<signature>
 * subject: "admin" or "admin:<userId>" for admins, "p:<partnerId>" for turf owners, "s:<staffId>" for staff.
 * Returns the subject when the token is valid, otherwise null.
 */
export function verifySessionToken(token: string | undefined, role: Role): string | null {
  const secret = sessionSecret();
  if (!token || !secret) return null;

  const parts = token.split('.');
  // Must have exactly 4 parts; more would mean a subject or signature containing dots snuck in.
  if (parts.length !== 4) return null;
  const [tokenRole, subject, expiresAt, signature] = parts;
  if (tokenRole !== role || !subject || !expiresAt || !signature) return null;
  // `NaN < now` is false, so a non-numeric expiry must be rejected explicitly
  const expiry = Number(expiresAt);
  if (!Number.isFinite(expiry) || expiry < Date.now() / 1000) return null;

  // Validate subject shape to prevent unexpected values reaching the application.
  const subjectOk = role === 'admin'
    ? subject === 'admin' || /^admin:[a-z0-9_-]+$/i.test(subject)
    : /^[ps]:[a-z0-9_-]+$/i.test(subject);
  if (!subjectOk) return null;

  if (isSessionRevoked(token, expiry)) return null;

  return safeEqual(signature, sign(`${tokenRole}.${subject}.${expiresAt}`, secret)) ? subject : null;
}

export async function createSession(role: Role, subject: string) {
  const secret = sessionSecret();
  if (!secret) throw new Error('SESSION_SECRET is not set');
  if (subject.includes('.')) throw new Error('Invalid session subject');

  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = `${role}.${subject}.${expiresAt}`;

  (await cookies()).set(sessionCookieName(role), `${payload}.${sign(payload, secret)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

// Only a hash is stored, so the database never holds a usable session token
const revocationKey = (token: string) => `revoked-session:${createHash('sha256').update(token).digest('base64url')}`;

// Imported on demand: proxy.ts uses this module for signature checks and must not pull in the database client
const sharedStore = () => import('@/modules/shared/backend/shared-rate-limit');

export async function deleteSession(role: Role) {
  const jar = await cookies();
  const token = jar.get(sessionCookieName(role))?.value;
  if (token && verifySessionToken(token, role)) {
    revokeSession(token);
    await (await sharedStore()).sharedMark(revocationKey(token), SESSION_MAX_AGE * 1000);
  }
  jar.delete(sessionCookieName(role));
}

/*
 * Local development only: `next dev` on your own machine skips the admin and partner login so you can
 * walk straight into the dashboards. It is never active on a deployed site (Vercel, `next start`, any
 * production build), where the real login always applies.
 */
export function devLoginSkipped() {
  return process.env.NODE_ENV === 'development' && !process.env.VERCEL;
}

export async function getSessionSubject(role: Role) {
  if (devLoginSkipped()) return role === 'admin' ? 'admin' : 'p:partner_oyun';

  const token = (await cookies()).get(sessionCookieName(role))?.value;
  const subject = verifySessionToken(token, role);
  if (!token || !subject) return null;
  return (await (await sharedStore()).sharedMarked(revocationKey(token), SESSION_MAX_AGE * 1000)) ? null : subject;
}

export async function hasSession(role: Role) {
  return (await getSessionSubject(role)) !== null;
}
