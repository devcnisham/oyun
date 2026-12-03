import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const claimed = new Set<string>();
const calls: { fn: string; args: Record<string, unknown> }[] = [];

vi.mock('@/modules/shared/database/supabase/admin', () => ({
  supabaseConfigured: () => true,
  createAdminClient: () => ({
    rpc: async (fn: string, args: { p_event_key: string } & Record<string, unknown>) => {
      calls.push({ fn, args });
      if (fn === 'confirm_payment') return { data: 'confirmed', error: null };
      if (fn === 'record_refund') return { data: true, error: null };
      if (fn === 'release_payment_event') {
        claimed.delete(args.p_event_key);
        return { data: null, error: null };
      }
      const fresh = !claimed.has(args.p_event_key);
      claimed.add(args.p_event_key);
      return { data: fresh, error: null };
    },
  }),
}));

describe('payment hardening', () => {
  beforeEach(() => {
    claimed.clear();
    vi.resetModules();
    vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_key');
    vi.stubEnv('RAZORPAY_KEY_SECRET', 'secret');
  });

  test('a second server instance does not refund the same payment again', async () => {
    const gateway = vi.fn(async () => new Response(JSON.stringify({ id: 'rfnd_1' })));
    vi.stubGlobal('fetch', gateway);
    const first = await import('@/modules/web/backend/payments');
    await first.autoRefundRaceLostPayment({ paymentId: 'pay_1', amount: 100 });
    vi.resetModules();
    const second = await import('@/modules/web/backend/payments');
    await second.autoRefundRaceLostPayment({ paymentId: 'pay_1', amount: 100 });
    expect(gateway).toHaveBeenCalledTimes(1);
  });

  test('a refund the gateway rejected can be tried again', async () => {
    const gateway = vi.fn(async () => new Response('{}', { status: 500 }));
    vi.stubGlobal('fetch', gateway);
    const first = await import('@/modules/web/backend/payments');
    expect((await first.autoRefundRaceLostPayment({ paymentId: 'pay_2', amount: 100 })).status).toBe('queued');
    vi.resetModules();
    const second = await import('@/modules/web/backend/payments');
    await second.autoRefundRaceLostPayment({ paymentId: 'pay_2', amount: 100 });
    expect(gateway).toHaveBeenCalledTimes(2);
  });

  test('the test webhook secret is only used in local development and tests', async () => {
    vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', '');
    const { razorpayWebhookSecret } = await import('@/modules/web/backend/payments');
    for (const env of ['production', 'staging', '']) {
      vi.stubEnv('NODE_ENV', env);
      expect(razorpayWebhookSecret()).toBeUndefined();
    }
    vi.stubEnv('NODE_ENV', 'development');
    expect(razorpayWebhookSecret()).toBe('test_webhook_secret');
  });
});

describe('payment records match the database', () => {
  test('the webhook amount in paise is confirmed in rupees', async () => {
    vi.resetModules();
    claimed.clear();
    calls.length = 0;
    vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'whsec');
    const { processPaymentWebhook } = await import('@/modules/web/backend/payments');
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_u', order_id: 'order_u', amount: 90000 } } } });
    await processPaymentWebhook(body, createHmac('sha256', 'whsec').update(body).digest('hex'));
    expect(calls.find((c) => c.fn === 'confirm_payment')?.args.p_amount).toBe(900);
  });

  test('a refund is recorded against its order, in rupees', async () => {
    vi.resetModules();
    claimed.clear();
    calls.length = 0;
    vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_key');
    vi.stubEnv('RAZORPAY_KEY_SECRET', 'secret');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id: 'rfnd_9' }))));
    const { autoRefundRaceLostPayment } = await import('@/modules/web/backend/payments');
    await autoRefundRaceLostPayment({ paymentId: 'pay_r', orderId: 'order_r', amount: 90000, reason: 'race' });
    expect(calls.find((c) => c.fn === 'record_refund')?.args).toEqual({ p_provider_order_id: 'order_r', p_provider_refund_id: 'rfnd_9', p_status: 'processed', p_amount: 900, p_reason: 'race' });
  });

  test('production without gateway keys never reports a refund as processed', async () => {
    vi.resetModules();
    claimed.clear();
    vi.stubEnv('RAZORPAY_KEY_ID', '');
    vi.stubEnv('RAZORPAY_KEY_SECRET', '');
    vi.stubEnv('NODE_ENV', 'production');
    const { autoRefundRaceLostPayment } = await import('@/modules/web/backend/payments');
    expect((await autoRefundRaceLostPayment({ paymentId: 'pay_nk', amount: 100 })).status).toBe('queued');
  });
});
