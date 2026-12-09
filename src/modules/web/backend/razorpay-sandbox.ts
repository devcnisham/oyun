import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

const api = 'https://api.razorpay.com/v1';

// Test keys only: the switch is development-only and a live key (rzp_live_) turns it off.
export function razorpaySandboxEnabled() {
  return process.env.NODE_ENV === 'development' &&
    process.env.RAZORPAY_SANDBOX_ENABLED === 'true' &&
    /^rzp_test_\w+$/.test(process.env.RAZORPAY_SANDBOX_KEY_ID ?? '') &&
    Boolean(process.env.RAZORPAY_SANDBOX_KEY_SECRET);
}

const secret = () => process.env.RAZORPAY_SANDBOX_KEY_SECRET!;
const hmac = (text: string) => createHmac('sha256', secret()).update(text).digest('hex');
const proofFor = (orderId: string, paise: number, holder: string) => hmac(JSON.stringify([orderId, paise, holder]));

function same(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

async function request(path: string, body?: object) {
  if (!razorpaySandboxEnabled()) throw new Error('Razorpay sandbox is disabled');
  const login = Buffer.from(`${process.env.RAZORPAY_SANDBOX_KEY_ID}:${secret()}`).toString('base64');
  const response = await fetch(api + path, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
    headers: { 'content-type': 'application/json', authorization: `Basic ${login}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`Razorpay returned HTTP ${response.status}`);
  return response.json();
}

export async function openRazorpayOrder(amount: number, holder: string) {
  const paise = Math.round(amount * 100);
  if (!Number.isSafeInteger(paise) || paise < 100) throw new Error('Invalid sandbox amount');
  const order = await request('/orders', { amount: paise, currency: 'INR', receipt: `oyun_test_${randomUUID()}` });
  if (typeof order.id !== 'string' || !/^order_\w+$/.test(order.id) || order.amount !== paise || order.currency !== 'INR') {
    throw new Error('Invalid Razorpay order response');
  }
  return { orderId: order.id as string, paise, proof: proofFor(order.id, paise, holder), keyId: process.env.RAZORPAY_SANDBOX_KEY_ID! };
}

// The browser hands back Razorpay's signature; we check it, then ask Razorpay whether the order is really paid.
export async function verifyRazorpayPayment(orderId: string, paymentId: string, signature: string, paise: number, proof: string, holder: string) {
  if (!razorpaySandboxEnabled() || !/^order_\w+$/.test(orderId) || !/^pay_\w+$/.test(paymentId) ||
      !Number.isSafeInteger(paise) || paise < 100 || !/^[a-f0-9]{64}$/.test(signature) || !/^[a-f0-9]{64}$/.test(proof) ||
      !same(proof, proofFor(orderId, paise, holder)) || !same(signature, hmac(`${orderId}|${paymentId}`))) return false;
  const order = await request(`/orders/${orderId}`);
  return order.id === orderId && order.status === 'paid' && order.currency === 'INR' && order.amount === paise;
}
