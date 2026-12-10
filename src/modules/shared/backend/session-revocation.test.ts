import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// One "database" shared by every module instance, like Postgres shared by serverless instances
const shared = new Map<string, number>();
const jar = new Map<string, string>();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { value: jar.get(n) } : undefined),
    set: (n: string, v: string) => jar.set(n, v),
    delete: (n: string) => jar.delete(n),
  }),
}));
vi.mock('@/modules/shared/database/supabase/admin', () => ({
  supabaseConfigured: () => true,
  createAdminClient: () => ({
    rpc: async (fn: string, args: { p_key: string }) => {
      if (fn === 'rl_hit') shared.set(args.p_key, (shared.get(args.p_key) ?? 0) + 1);
      return { data: shared.get(args.p_key) ?? 0, error: null };
    },
  }),
}));

const SECRET = 'test-secret';
const makeToken = () => {
  const payload = `admin.admin.${Math.floor(Date.now() / 1000) + 60}`;
  return `${payload}.${createHmac('sha256', SECRET).update(payload).digest('base64url')}`;
};

describe('session revocation across server instances', () => {
  beforeEach(() => {
    vi.stubEnv('SESSION_SECRET', SECRET);
    shared.clear();
    jar.clear();
  });

  test('a token logged out on one instance is rejected on another', async () => {
    const token = makeToken();
    jar.set('sa_admin_session', token);
    const first = await import('@/modules/shared/backend/session');
    expect(await first.getSessionSubject('admin')).toBe('admin');
    await first.deleteSession('admin');

    vi.resetModules(); // a fresh instance: empty memory
    const second = await import('@/modules/shared/backend/session');
    jar.set('sa_admin_session', token); // replay of a copied cookie
    expect(await second.getSessionSubject('admin')).toBeNull();
  });

  test('the raw token is never stored', async () => {
    const token = makeToken();
    jar.set('sa_admin_session', token);
    const session = await import('@/modules/shared/backend/session');
    await session.deleteSession('admin');
    expect(shared.size).toBe(1);
    expect([...shared.keys()][0]).not.toContain(token);
  });
});
