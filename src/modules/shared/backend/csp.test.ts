import { describe, expect, test, vi } from 'vitest';
import { buildCsp } from '@/modules/shared/backend/csp';

describe('Content Security Policy (CSP)', () => {
  test('static CSP includes unsafe-inline when no nonce is provided', () => {
    const csp = buildCsp(undefined, false);
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("'strict-dynamic'");
    expect(csp).not.toContain("'nonce-");
  });

  test('nonce-based CSP uses a nonce without strict-dynamic (so host-listed loaders like Clerk still run), dropping unsafe-inline from script-src', () => {
    const nonce = 'test-nonce-12345';
    const csp = buildCsp(nonce, false);
    const scriptSrc = csp.split(';').find((s) => s.trim().startsWith('script-src')) ?? '';
    expect(scriptSrc).toContain(`'nonce-${nonce}'`);
    expect(scriptSrc).not.toContain("'strict-dynamic'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });

  test('development mode includes unsafe-eval for React debugging', () => {
    const cspDev = buildCsp('dev-nonce', true);
    expect(cspDev).toContain("'unsafe-eval'");

    const cspProd = buildCsp('prod-nonce', false);
    expect(cspProd).not.toContain("'unsafe-eval'");
  });

  test('allows Google Maps frames without opening arbitrary frame origins', () => {
    const frameSrc = buildCsp('abc', false).split(';').find((d) => d.trim().startsWith('frame-src')) ?? '';
    expect(frameSrc.trim()).toBe("frame-src https://www.google.com https://maps.google.com");
  });
});

describe('Razorpay test checkout', () => {
  test('opens the Razorpay hosts only in development with the sandbox switch on', () => {
    vi.stubEnv('RAZORPAY_SANDBOX_ENABLED', 'true');
    const dev = buildCsp('n', true);
    expect(dev).toContain('https://checkout.razorpay.com');
    expect(dev).toContain('https://api.razorpay.com');
    expect(buildCsp('n', false)).not.toContain('razorpay');
    vi.stubEnv('RAZORPAY_SANDBOX_ENABLED', 'false');
    expect(buildCsp('n', true)).not.toContain('razorpay');
    vi.unstubAllEnvs();
  });
});

describe('Cashfree test checkout on the demo site', () => {
  test('opens the Cashfree test hosts on a demo deployment even though it is built as production', () => {
    vi.stubEnv('DEMO_MODE', 'true');
    vi.stubEnv('CASHFREE_SANDBOX_APP_ID', 'app_fixture');
    vi.stubEnv('CASHFREE_SANDBOX_SECRET', 'secret_fixture');
    const csp = buildCsp('n', false);
    expect(csp).toContain('https://sdk.cashfree.com');
    expect(csp).toContain('https://sandbox.cashfree.com');
    vi.stubEnv('DEMO_MODE', '');
    expect(buildCsp('n', false)).not.toContain('cashfree');
    vi.unstubAllEnvs();
  });
});
