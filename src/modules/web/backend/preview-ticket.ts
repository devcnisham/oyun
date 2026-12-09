import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { storageInfo } from '@/modules/shared/database/store';
import type { Booking } from '@/modules/shared/database/types';
import { deviceHolder } from '@/modules/web/lib/device-holder';

const prefix = 'oyun_preview_ticket_';
const maxAge = 24 * 60 * 60;
const maxTickets = 3;
const bookingId = /^bk_[a-f0-9]{12}$/;

function previewKey() {
  const secret = process.env.OYUN_PREVIEW_TICKET_KEY;
  if (process.env.VERCEL_ENV !== 'preview' || process.env.ALLOW_EPHEMERAL_BOOKINGS !== 'true' ||
      storageInfo().backend !== 'local-file' || !secret || !/^[a-f0-9]{64}$/.test(secret)) return null;
  return Buffer.from(secret, 'hex');
}

export function sealPreviewTicket(booking: Booking, holder: string | null) {
  const key = previewKey();
  if (!key || !holder) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(holder));
  const body = Buffer.concat([
    cipher.update(JSON.stringify({ booking, expiresAt: Date.now() + maxAge * 1000 }), 'utf8'),
    cipher.final(),
  ]);
  const value = Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
  if (value.length > 3800) throw new Error('Preview ticket exceeds cookie size');
  return value;
}

export async function savePreviewTicket(id: string, value: string) {
  const jar = await cookies();
  const previous = jar.getAll().filter((cookie) => cookie.name.startsWith(prefix));
  for (const cookie of previous.slice(0, Math.max(0, previous.length - maxTickets + 1))) {
    jar.delete(cookie.name);
  }
  jar.set(prefix + id, value, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge });
}

export async function readPreviewTickets(ids: string[]): Promise<Booking[]> {
  const key = previewKey();
  if (!key || !ids.length) return [];
  const holder = await deviceHolder(false);
  if (!holder) return [];
  const jar = await cookies();
  const requested = new Set(ids.filter((id) => bookingId.test(id)));
  return jar.getAll().filter(({ name }) => name.startsWith(prefix)).flatMap(({ name, value }) => {
    const id = name.slice(prefix.length);
    if (!requested.has(id) || value.length > 3800) return [];
    try {
      const payload = Buffer.from(value, 'base64url');
      const decipher = createDecipheriv('aes-256-gcm', key, payload.subarray(0, 12));
      decipher.setAAD(Buffer.from(holder));
      decipher.setAuthTag(payload.subarray(12, 28));
      const { booking, expiresAt } = JSON.parse(Buffer.concat([
        decipher.update(payload.subarray(28)), decipher.final(),
      ]).toString('utf8')) as { booking: Booking; expiresAt: number };
      return booking.id === id && expiresAt > Date.now() ? [booking] : [];
    } catch {
      return [];
    }
  });
}
