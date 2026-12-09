'use server';

import { headers } from 'next/headers';
import { newId } from '@/modules/shared/database/ids';
import { normalizePhone } from '@/modules/shared/lib/pricing';
import { clientIpFrom } from '@/modules/shared/backend/client-ip';
import { sharedRateLimit } from '@/modules/shared/backend/shared-rate-limit';
import { getDb, mutate } from '@/modules/shared/database/store';

const EMAIL = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;

export interface JoinInterestResult {
  ok: boolean;
  error?: string;
}

// Someone asks to hear when booking opens: a 10-digit mobile number or an email address
export async function joinInterestList(raw: string, source = 'landing'): Promise<JoinInterestResult> {
  const text = String(raw ?? '').trim();
  let kind: 'phone' | 'email';
  let contact: string;
  if (text.includes('@')) {
    contact = text.toLowerCase();
    if (contact.length > 120 || !EMAIL.test(contact)) return { ok: false, error: 'Enter a valid email address' };
    kind = 'email';
  } else {
    contact = normalizePhone(text);
    if (!/^[6-9]\d{9}$/.test(contact)) return { ok: false, error: 'Enter a 10-digit mobile number or an email address' };
    kind = 'phone';
  }

  let ip = 'unknown';
  try {
    ip = clientIpFrom(await headers());
  } catch {
    // Called outside a request (tests): the per-contact limit still applies
  }
  if (!(await sharedRateLimit(`interest:${ip}`, 10, 60_000)) || !(await sharedRateLimit(`interest:${contact}`, 3, 60_000))) {
    return { ok: false, error: 'Too many tries. Please wait a minute and try again.' };
  }

  // Already on the list: say yes without storing it again, so nobody can tell who has signed up
  if ((await getDb()).interestSignups?.some((s) => s.contact === contact)) return { ok: true };
  await mutate((db) => {
    db.interestSignups ??= [];
    if (db.interestSignups.some((s) => s.contact === contact)) return;
    db.interestSignups.push({ id: newId('int'), kind, contact, source: String(source).slice(0, 40), createdAt: new Date().toISOString() });
  });
  return { ok: true };
}
