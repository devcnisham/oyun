// Admin actions leave a trace, and a temporary password cannot stay in use.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { makeDb } from '@/test/fixtures';
import type { Database } from '@/modules/shared/database/types';

const state = vi.hoisted(() => ({ db: null as unknown, subject: 'admin:ops_a' as string }));

vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined, set: () => {} }) }));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock('@/modules/shared/backend/session', () => ({
  hasSession: async () => true,
  getSessionSubject: async (role: string) => (role === 'admin' ? state.subject : state.subject),
}));
vi.mock('@/modules/shared/database/store', () => ({
  getDb: async () => state.db,
  mutate: async (fn: (db: Database) => unknown) => {
    const copy = structuredClone(state.db as Database);
    const result = await fn(copy);
    state.db = copy;
    return result;
  },
  newId: (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2)}`,
  newBookingCode: () => 'SA-NEW001',
}));

import { resetPartnerPassword, togglePartnerStatus } from '@/modules/admin/backend/admin-actions';
import { changePassword } from '@/modules/partner/backend/partner-actions';
import { getPartnerContext, requirePartner, requirePartnerAction } from '@/modules/shared/backend/partner-auth';

const db = () => state.db as Database;
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

describe('admin audit log and temporary passwords', () => {
  let partnerId: string;
  beforeEach(() => {
    const { db: fresh } = makeDb();
    partnerId = fresh.turfs[0].partnerId!;
    fresh.partners = [{ id: partnerId, name: 'Owner', email: 'o@example.com', phone: '9999999999', passwordHash: 'x', status: 'active', business: { legalName: 'O', gstin: '', address: '' }, createdAt: '2026-01-01T00:00:00Z' }];
    fresh.activity = [];
    state.db = fresh;
    state.subject = 'admin:ops_a';
  });

  test('a successful admin action records who did it and to what', async () => {
    await togglePartnerStatus({}, form({ partnerId }));
    expect(db().activity).toHaveLength(1);
    expect(db().activity![0]).toMatchObject({ partnerId: 'admin', by: 'admin:ops_a', action: 'togglePartnerStatus', detail: `partnerId=${partnerId}` });
  });

  test('a refused admin action records nothing', async () => {
    await togglePartnerStatus({}, form({ partnerId: 'missing' }));
    expect(db().activity).toHaveLength(0);
  });

  test('a reset password is flagged, never logged, and blocks the partner until changed', async () => {
    const result = await resetPartnerPassword({}, form({ partnerId }));
    const password = result!.ok!.split(': ').pop()!;
    expect(db().partners[0].mustChangePassword).toBe(true);
    expect(JSON.stringify(db().activity)).not.toContain(password);

    state.subject = `p:${partnerId}`;
    await expect(requirePartner()).rejects.toThrow('redirect:/partner/change-password');
    await expect(requirePartnerAction('bookings')).rejects.toThrow(/temporary password/);

    const changed = await changePassword({}, form({ current: password, next: 'my-own-long-password', confirm: 'my-own-long-password' }));
    expect(changed!.error).toBeUndefined();
    expect(db().partners[0].mustChangePassword).toBe(false);
    expect((await getPartnerContext())!.mustChangePassword).toBe(false);
    await expect(requirePartner()).resolves.toBeTruthy();
  });
});
