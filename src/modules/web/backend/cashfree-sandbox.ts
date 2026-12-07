import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

const api = 'https://sandbox.cashfree.com/pg';

export function sandboxEnabled() {
  return process.env.NODE_ENV === 'development' &&
    process.env.CASHFREE_SANDBOX_ENABLED === 'true' &&
    Boolean(process.env.CASHFREE_SANDBOX_APP_ID && process.env.CASHFREE_SANDBOX_SECRET);
}

function signature(orderId: string, paise: number, holder: string) {
  return createHmac('sha256', process.env.CASHFREE_SANDBOX_SECRET!)
    .update(JSON.stringify([orderId, paise, holder])).digest('hex');
}

async function request(path: string, body?: object) {
  if (!sandboxEnabled()) throw new Error('Cashfree sandbox is disabled');
  const response = await fetch(api + path, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
    headers: {
      'content-type': 'application/json',
      'x-api-version': '2025-01-01',
      'x-client-id': process.env.CASHFREE_SANDBOX_APP_ID!,
      'x-client-secret': process.env.CASHFREE_SANDBOX_SECRET!,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`Cashfree returned HTTP ${response.status}`);
  return response.json();
}

export async function openSandboxOrder(amount: number, holder: string, host: string, turfId: string) {
  const paise = Math.round(amount * 100);
  if (!Number.isSafeInteger(paise) || paise < 100) throw new Error('Invalid sandbox amount');
  if (!/^(?:localhost|127\.0\.0\.1)(?::[0-9]{1,5})?$/.test(host)) {
    throw new Error('Cashfree sandbox checkout requires a local address');
  }
  const returnUrl = new URL(`/arenas/${encodeURIComponent(turfId)}`, `http://${host}`);
  returnUrl.search = '?cashfree_order={order_id}';
  const orderId = `oyun_test_${randomUUID()}`;
  const order = await request('/orders', {
    order_id: orderId,
    order_amount: paise / 100,
    order_currency: 'INR',
    customer_details: { customer_id: 'oyun_sandbox_fixture', customer_phone: '9876543210' },
    order_note: 'OYUN sandbox booking checkout',
    order_meta: { return_url: returnUrl.href },
  });
  if (order.order_id !== orderId || typeof order.payment_session_id !== 'string' || !order.payment_session_id.startsWith('session_')) {
    throw new Error('Invalid Cashfree checkout response');
  }
  return { orderId, paise, proof: signature(orderId, paise, holder), sessionId: order.payment_session_id as string };
}

export async function verifySandboxOrder(orderId: string, paise: number, proof: string, holder: string) {
  if (!sandboxEnabled() || !/^oyun_test_[a-f0-9-]{36}$/.test(orderId) ||
      !Number.isSafeInteger(paise) || paise < 100 || !/^[a-f0-9]{64}$/.test(proof) ||
      !timingSafeEqual(Buffer.from(proof), Buffer.from(signature(orderId, paise, holder)))) return false;
  const order = await request(`/orders/${orderId}`);
  return order.order_id === orderId && order.order_status === 'PAID' &&
    order.order_currency === 'INR' && typeof order.order_amount === 'number' &&
    Math.round(order.order_amount * 100) === paise;
}
