import crypto from 'node:crypto';
import { supabaseConfigured, createAdminClient } from '@/modules/shared/database/supabase/admin';
import { v2SlotsEnabled } from '@/modules/shared/database/store';

export interface PaymentWebhookEvent {
  event: string;
  payload: {
    payment?: {
      entity: {
        id: string;
        order_id: string;
        amount: number;
        status: string;
        contact?: string;
        email?: string;
        notes?: Record<string, string>;
      };
    };
    order?: {
      entity: {
        id: string;
        amount: number;
        status: string;
        notes?: Record<string, string>;
      };
    };
  };
}

export interface RefundResult {
  ok: boolean;
  refundId: string;
  status: 'processed' | 'queued' | 'already_processed';
  amount: number;
  reason: string;
}

export interface WebhookProcessResult {
  ok: boolean;
  action: 'confirmed' | 'already_confirmed' | 'refunded_due_to_race' | 'ignored';
  orderId?: string;
  paymentId?: string;
  refundId?: string;
  error?: string;
  // The failure was ours (database), not the sender's: answer with a 5xx so the gateway retries
  retryable?: boolean;
}

// In-memory registry of processed events and refunds for testing and local fallback
const processedEvents = new Set<string>();
const processedRefunds = new Map<string, RefundResult>();
// In-memory slot claim tracker for local testing when Postgres is not running
const memorySlotWinners = new Map<string, string>(); // slotKey -> orderId

export function resetPaymentStateForTesting(): void {
  processedEvents.clear();
  processedRefunds.clear();
  memorySlotWinners.clear();
}

/**
 * Records a webhook event once in Postgres (claim_payment_event, supabase/setup/15-payment-events.sql)
 * so a replay landing on another serverless instance is still recognised. 'unavailable' means no
 * database or the step has not been run yet: the caller falls back to the per-instance set.
 */
async function claimPaymentEvent(eventKey: string, orderId: string, paymentId: string): Promise<'claimed' | 'duplicate' | 'unavailable'> {
  if (!supabaseConfigured()) return 'unavailable';
  try {
    const { data, error } = await createAdminClient().rpc('claim_payment_event', {
      p_event_key: eventKey,
      p_order_id: orderId,
      p_payment_id: paymentId,
    });
    if (error) return 'unavailable';
    return data === true ? 'claimed' : 'duplicate';
  } catch {
    return 'unavailable';
  }
}

// Gives a claimed event back after a failed confirm, so the gateway's retry is processed instead of ignored
async function releasePaymentEvent(eventKey: string, claimed: 'claimed' | 'unavailable'): Promise<void> {
  if (claimed === 'unavailable') {
    processedEvents.delete(eventKey);
    return;
  }
  try {
    await createAdminClient().rpc('release_payment_event', { p_event_key: eventKey });
  } catch (err) {
    console.error('[payment] could not release the event claim; a retry will be ignored:', err);
  }
}

/**
 * Webhook signing secret. Fails closed everywhere except local development and tests: an unset variable
 * must never fall back to a published string on a deployed server, or anyone could forge a "payment captured" event and confirm a booking unpaid.
 */
export function razorpayWebhookSecret(): string | undefined {
  if (process.env.RAZORPAY_WEBHOOK_SECRET) return process.env.RAZORPAY_WEBHOOK_SECRET;
  const local = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';
  return local ? 'test_webhook_secret' : undefined;
}

/**
 * Verifies Razorpay webhook HMAC SHA256 signature in constant time.
 */
export function verifyRazorpaySignature(payload: string, signature: string, secret: string): boolean {
  if (!signature || !secret || !payload) return false;
  try {
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    const sigBuf = Buffer.from(signature, 'utf8');
    if (expectedBuf.length !== sigBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, sigBuf);
  } catch {
    return false;
  }
}

/**
 * Dispatches a customer refund notification (brief workflow 2.1: H -> race lost -> R[Auto refund] -> N2[Notify refund]).
 * Audit logs the refund without sensitive PII.
 */
export function notifyCustomerRefund(details: {
  paymentId: string;
  amount: number;
  reason: string;
  bookingId?: string;
}): void {
  // Audit log with sanitized details (no phone numbers, emails, or auth tokens)
  console.info(`[AUDIT] Automated refund dispatched: payment=${details.paymentId} amount=₹${Math.round(details.amount / 100)} reason="${details.reason}"`);
}

/**
 * Automatically refunds a payment when two payments race for the same slot.
 * Idempotent: calling multiple times for the same paymentId will not issue duplicate refunds.
 */
export async function autoRefundRaceLostPayment(params: {
  paymentId: string;
  orderId?: string;
  bookingId?: string;
  amount: number;
  reason?: string;
}): Promise<RefundResult> {
  const { paymentId, amount, bookingId, reason = 'Slot taken before payment arrived' } = params;

  // 1. Idempotency check
  if (processedRefunds.has(paymentId)) {
    return processedRefunds.get(paymentId)!;
  }

  let refundId = `rfnd_race_${crypto.createHash('sha256').update(paymentId).digest('hex').slice(0, 14)}`;
  let status: 'processed' | 'queued' = 'processed';

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  // Claimed in Postgres so another serverless instance cannot issue the same refund
  const refundKey = `refund:${paymentId}`;
  const claimed = await claimPaymentEvent(refundKey, params.orderId ?? '', paymentId);
  if (claimed === 'duplicate') {
    // Already issued, or being issued right now: report it as pending rather than claim it went through
    return { ok: true, refundId, status: 'queued', amount, reason };
  }

  // 2. Gateway refund if live/test credentials are configured
  const gateway = Boolean(keyId && keySecret && !keyId.startsWith('dummy_'));
  // A deployed server without keys has not returned any money
  if (!gateway && process.env.NODE_ENV === 'production') status = 'queued';
  if (gateway) {
    try {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount,
          notes: {
            reason,
            bookingId: bookingId ?? 'race_lost',
            auto_refund: 'race_condition_guard',
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        refundId = data.id || refundId;
        status = 'processed';
      } else {
        console.error(`[payment] Razorpay refund API failed for ${paymentId}: ${res.status}`);
        status = 'queued'; // Queued for retry runbook (SEV-2)
      }
    } catch (err) {
      console.error(`[payment] Network error issuing refund for ${paymentId}:`, err);
      status = 'queued';
    }
  }

  // 3. Record in PostgreSQL (public.record_refund, supabase/setup/24-record-refund.sql)
  if (supabaseConfigured() && params.orderId) {
    try {
      const { error } = await createAdminClient().rpc('record_refund', {
        p_provider_order_id: params.orderId,
        p_provider_refund_id: status === 'processed' ? refundId : null,
        p_status: status === 'processed' ? 'processed' : 'pending',
        p_amount: amount / 100,
        p_reason: reason,
      });
      if (error) console.error('[payment] could not record the refund:', error.message);
    } catch (dbErr) {
      console.error('[payment] could not record the refund:', dbErr);
    }
  }

  const result: RefundResult = {
    ok: true,
    refundId,
    status,
    amount,
    reason,
  };

  // A refund the gateway did not take must stay retryable
  if (status === 'queued') {
    if (claimed === 'claimed') await releasePaymentEvent(refundKey, claimed);
  } else {
    processedRefunds.set(paymentId, result);
  }

  // 4. Notify customer and audit log
  notifyCustomerRefund({ paymentId, amount, reason, bookingId });

  return result;
}

/**
 * Confirms payment in the database or returns 'refund_needed' if the slot was taken.
 */
export async function confirmSlotPayment(
  providerOrderId: string,
  providerPaymentId: string,
  amount: number,
  slotKey?: string
): Promise<'confirmed' | 'already_confirmed' | 'refund_needed'> {
  // If Supabase v2 is configured, invoke the database RPC wrapper
  if (supabaseConfigured()) {
    try {
      const admin = createAdminClient();
      const { data, error } = await admin.rpc('confirm_payment', {
        p_provider_order_id: providerOrderId,
        p_provider_payment_id: providerPaymentId,
        // The gateway reports paise; oyun.payments.amount is in rupees
        p_amount: amount / 100,
      });
      if (error) {
        console.error('[payment] confirm_payment RPC failed:', error);
        throw error;
      }
      return data as 'confirmed' | 'already_confirmed' | 'refund_needed';
    } catch (rpcErr) {
      // With v2 slots the database is the only truth: confirming from memory would accept money for a booking
      // that was never confirmed. Let the caller answer with an error so the gateway retries.
      if (v2SlotsEnabled()) throw rpcErr;
      console.warn('[payment] RPC fallback to memory state:', rpcErr);
    }
  }

  // Memory fallback for tests / local development
  if (slotKey) {
    const currentWinner = memorySlotWinners.get(slotKey);
    if (!currentWinner) {
      memorySlotWinners.set(slotKey, providerOrderId);
      return 'confirmed';
    }
    if (currentWinner === providerOrderId) {
      return 'already_confirmed';
    }
    // A different order already won this slot -> race condition lost!
    return 'refund_needed';
  }

  return 'confirmed';
}

/**
 * Handles incoming Razorpay webhook event, verifies idempotency, confirms payment,
 * and executes automatic refund if race condition lost.
 */
export async function processPaymentWebhook(
  rawBody: string,
  signature: string
): Promise<WebhookProcessResult> {
  const secret = razorpayWebhookSecret() ?? '';
  const isValid = verifyRazorpaySignature(rawBody, signature, secret);
  if (!isValid) {
    return { ok: false, action: 'ignored', error: 'invalid_signature' };
  }

  let eventObj: PaymentWebhookEvent;
  try {
    eventObj = JSON.parse(rawBody);
  } catch {
    return { ok: false, action: 'ignored', error: 'invalid_json' };
  }

  const payment = eventObj.payload?.payment?.entity;
  const orderId = payment?.order_id || eventObj.payload?.order?.entity?.id;
  const paymentId = payment?.id;
  const amount = payment?.amount ?? eventObj.payload?.order?.entity?.amount ?? 0;
  const slotKey = payment?.notes?.slot_key || eventObj.payload?.order?.entity?.notes?.slot_key;
  const bookingId = payment?.notes?.booking_id || eventObj.payload?.order?.entity?.notes?.booking_id;

  if (!orderId || !paymentId) {
    return { ok: true, action: 'ignored', error: 'missing_identifiers' };
  }

  // Idempotency: ignore duplicate webhook delivery. Prefer Postgres (P11-02) so a replay
  // that lands on another serverless instance is still recognised; fall back to memory.
  const eventKey = `${orderId}:${paymentId}`;
  const claimed = await claimPaymentEvent(eventKey, orderId, paymentId);
  if (claimed === 'duplicate') {
    return { ok: true, action: 'already_confirmed', orderId, paymentId };
  }
  if (claimed === 'unavailable') {
    if (processedEvents.has(eventKey)) {
      return { ok: true, action: 'already_confirmed', orderId, paymentId };
    }
    processedEvents.add(eventKey);
  }

  // Attempt to confirm the slot booking
  let confirmResult: Awaited<ReturnType<typeof confirmSlotPayment>>;
  try {
    confirmResult = await confirmSlotPayment(orderId, paymentId, amount, slotKey);
  } catch (err) {
    console.error('[payment] could not confirm the payment; releasing the event for a retry:', err);
    await releasePaymentEvent(eventKey, claimed);
    return { ok: false, action: 'ignored', orderId, paymentId, error: 'confirm_failed', retryable: true };
  }

  if (confirmResult === 'confirmed') {
    return { ok: true, action: 'confirmed', orderId, paymentId };
  }

  if (confirmResult === 'already_confirmed') {
    return { ok: true, action: 'already_confirmed', orderId, paymentId };
  }

  // FAILURE BRANCH: 'refund_needed' (another payment captured this slot first)
  const refund = await autoRefundRaceLostPayment({
    paymentId,
    orderId,
    bookingId,
    amount,
    reason: 'Slot taken before payment arrived (race condition)',
  });

  return {
    ok: true,
    action: 'refunded_due_to_race',
    orderId,
    paymentId,
    refundId: refund.refundId,
  };
}

export interface RazorpayOrderResult {
  ok: boolean;
  orderId?: string;
  amount?: number;
  currency?: string;
  keyId?: string;
  error?: string;
}

/**
 * Creates a Razorpay checkout order on the server.
 * Returns order ID and amount in paise for client checkout SDK.
 */
export async function createRazorpayOrder(params: {
  amount: number; // in rupees
  currency?: string;
  receipt?: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResult> {
  const { amount, currency = 'INR', receipt, notes } = params;
  if (!amount || amount <= 0) {
    return { ok: false, error: 'invalid_amount' };
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const amountPaise = Math.round(amount * 100);

  if (keyId && keySecret && !keyId.startsWith('dummy_')) {
    try {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency,
          receipt: receipt || `rcpt_${crypto.randomBytes(6).toString('hex')}`,
          notes: notes || {},
        }),
      });

      if (res.ok) {
        const data = await res.json();
        return {
          ok: true,
          orderId: data.id,
          amount: data.amount,
          currency: data.currency,
          keyId,
        };
      }
      const errData = await res.json().catch(() => ({}));
      return { ok: false, error: errData.error?.description || `Gateway error (${res.status})` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
    }
  }

  // Fallback for tests & development only. In production a missing key must fail, not mint fake orders.
  if (process.env.NODE_ENV === 'production') {
    return { ok: false, error: 'payments_not_configured' };
  }
  const syntheticOrderId = `order_${crypto.createHash('sha256').update(`${amount}:${Date.now()}:${Math.random()}`).digest('hex').slice(0, 14)}`;
  return {
    ok: true,
    orderId: syntheticOrderId,
    amount: amountPaise,
    currency,
    keyId: keyId || 'rzp_test_mock_key',
  };
}

