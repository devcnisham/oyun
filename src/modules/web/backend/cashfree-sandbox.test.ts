import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { openSandboxOrder, verifySandboxOrder } from './cashfree-sandbox';

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('CASHFREE_SANDBOX_ENABLED', 'true');
  vi.stubEnv('CASHFREE_SANDBOX_APP_ID', 'app_fixture');
  vi.stubEnv('CASHFREE_SANDBOX_SECRET', 'secret_fixture');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test('creates a sandbox order at the server quote and verifies a matching paid order', async () => {
  let orderId = '';
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    if (init.method === 'POST') {
      expect(url).toBe('https://sandbox.cashfree.com/pg/orders');
      const body = JSON.parse(init.body as string);
      expect(body).toMatchObject({
        order_amount: 150.25,
        order_currency: 'INR',
        order_meta: { return_url: 'http://localhost:3290/arenas/fixture?cashfree_order={order_id}' },
      });
      orderId = body.order_id;
      return Response.json({ order_id: orderId, payment_session_id: 'session_fixture' });
    }
    expect(url).toBe(`https://sandbox.cashfree.com/pg/orders/${orderId}`);
    return Response.json({ order_id: orderId, order_status: 'PAID', order_amount: 150.25, order_currency: 'INR' });
  });
  vi.stubGlobal('fetch', fetchMock);

  const order = await openSandboxOrder(150.25, 'first-device', 'localhost:3290', 'fixture');
  await expect(verifySandboxOrder(order.orderId, order.paise, order.proof, 'second-device')).resolves.toBe(false);
  await expect(verifySandboxOrder(order.orderId, order.paise + 1, order.proof, 'first-device')).resolves.toBe(false);
  await expect(verifySandboxOrder(order.orderId, order.paise, order.proof, 'first-device')).resolves.toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);

  fetchMock.mockResolvedValueOnce(Response.json({ order_id: orderId, order_status: 'ACTIVE', order_amount: 150.25, order_currency: 'INR' }));
  await expect(verifySandboxOrder(order.orderId, order.paise, order.proof, 'first-device')).resolves.toBe(false);
});

test('blocks the sandbox API in production even with credentials configured', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  await expect(openSandboxOrder(150, 'first-device', 'localhost:3290', 'fixture')).rejects.toThrow('disabled');
  expect(fetchMock).not.toHaveBeenCalled();
});
