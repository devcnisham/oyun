import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { openRazorpayOrder, razorpaySandboxEnabled, verifyRazorpayPayment } from './razorpay-sandbox';

const secret = 'secret_fixture';
const sign = (orderId: string, paymentId: string) => createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('RAZORPAY_SANDBOX_ENABLED', 'true');
  vi.stubEnv('RAZORPAY_SANDBOX_KEY_ID', 'rzp_test_fixture');
  vi.stubEnv('RAZORPAY_SANDBOX_KEY_SECRET', secret);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test('creates a test order at the server quote and verifies a matching paid order', async () => {
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    expect((init.headers as Record<string, string>).authorization).toBe(`Basic ${Buffer.from(`rzp_test_fixture:${secret}`).toString('base64')}`);
    if (init.method === 'POST') {
      expect(url).toBe('https://api.razorpay.com/v1/orders');
      expect(JSON.parse(init.body as string)).toMatchObject({ amount: 15025, currency: 'INR' });
      return Response.json({ id: 'order_fixture', amount: 15025, currency: 'INR', status: 'created' });
    }
    expect(url).toBe('https://api.razorpay.com/v1/orders/order_fixture');
    return Response.json({ id: 'order_fixture', amount: 15025, currency: 'INR', status: 'paid' });
  });
  vi.stubGlobal('fetch', fetchMock);

  const order = await openRazorpayOrder(150.25, 'first-device');
  expect(order).toMatchObject({ orderId: 'order_fixture', paise: 15025, keyId: 'rzp_test_fixture' });
  const good = sign('order_fixture', 'pay_fixture');
  const check = (paise: number, signature: string, holder: string) =>
    verifyRazorpayPayment(order.orderId, 'pay_fixture', signature, paise, order.proof, holder);

  await expect(check(order.paise, good, 'second-device')).resolves.toBe(false);
  await expect(check(order.paise + 1, good, 'first-device')).resolves.toBe(false);
  await expect(check(order.paise, sign('order_fixture', 'pay_other'), 'first-device')).resolves.toBe(false);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await expect(check(order.paise, good, 'first-device')).resolves.toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);

  fetchMock.mockResolvedValueOnce(Response.json({ id: 'order_fixture', amount: 15025, currency: 'INR', status: 'attempted' }));
  await expect(check(order.paise, good, 'first-device')).resolves.toBe(false);
});

test('is disabled in production, without keys, and for live keys', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('NODE_ENV', 'production');
  expect(razorpaySandboxEnabled()).toBe(false);
  await expect(openRazorpayOrder(150, 'first-device')).rejects.toThrow('disabled');
  vi.stubEnv('NODE_ENV', 'development');
  expect(razorpaySandboxEnabled()).toBe(true);
  vi.stubEnv('RAZORPAY_SANDBOX_KEY_ID', 'rzp_live_fixture');
  expect(razorpaySandboxEnabled()).toBe(false);
  vi.stubEnv('RAZORPAY_SANDBOX_KEY_ID', '');
  expect(razorpaySandboxEnabled()).toBe(false);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('rejects amounts below one rupee', async () => {
  vi.stubGlobal('fetch', vi.fn());
  await expect(openRazorpayOrder(0.5, 'first-device')).rejects.toThrow('Invalid');
});
