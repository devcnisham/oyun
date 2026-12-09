import { afterEach, describe, expect, test, vi } from 'vitest';
import { demoHostAllowed, demoMode, demoPaymentsEnabled } from '@/modules/shared/backend/demo';

afterEach(() => vi.unstubAllEnvs());

describe('demo site switches', () => {
  test('demo mode is on only when DEMO_MODE is exactly "true"', () => {
    expect(demoMode({})).toBe(false);
    expect(demoMode({ DEMO_MODE: '1' })).toBe(false);
    expect(demoMode({ DEMO_MODE: 'true' })).toBe(true);
  });

  test('test payments also need the Cashfree test keys', () => {
    expect(demoPaymentsEnabled({ DEMO_MODE: 'true' })).toBe(false);
    expect(demoPaymentsEnabled({ DEMO_MODE: 'true', CASHFREE_SANDBOX_APP_ID: 'app' })).toBe(false);
    expect(demoPaymentsEnabled({ CASHFREE_SANDBOX_APP_ID: 'app', CASHFREE_SANDBOX_SECRET: 'secret' })).toBe(false);
    expect(demoPaymentsEnabled({ DEMO_MODE: 'true', CASHFREE_SANDBOX_APP_ID: 'app', CASHFREE_SANDBOX_SECRET: 'secret' })).toBe(true);
  });

  test('the real OYUN hosts can never run the demo', () => {
    for (const host of ['oyun.co.in', 'www.oyun.co.in', 'book.oyun.co.in', 'app.oyun.co.in', 'help.oyun.co.in', 'partner.oyun.co.in', 'admin.oyun.co.in', 'WWW.OYUN.CO.IN:443']) {
      expect(demoHostAllowed(host), host).toBe(false);
    }
    for (const host of ['demo.oyun.co.in', 'oyun-abc123.vercel.app', 'localhost:3000']) {
      expect(demoHostAllowed(host), host).toBe(true);
    }
    expect(demoHostAllowed('')).toBe(false);
    expect(demoHostAllowed(null)).toBe(false);
  });
});
