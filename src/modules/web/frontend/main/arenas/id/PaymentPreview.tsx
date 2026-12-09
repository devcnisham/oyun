'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { rupees } from '@/modules/shared/lib/format';
import { ConfirmationMark, OyunLoader } from '@/modules/shared/frontend/OyunMotion';
import { sandboxOrderKey } from './CashfreeSandboxReturn';
import styles from './PaymentPreview.module.css';

const METHODS = [
  { id: 'upi', title: 'UPI', note: 'Pay with any UPI app', path: 'm7 4 9 8-9 8M13 4l9 8-9 8' },
  { id: 'card', title: 'Credit / Debit card', note: 'Visa, Mastercard, RuPay', path: 'M3 7h18M3 11h18M6 16h4M4 4h16a1 1 0 0 1 1 1v14H3V5a1 1 0 0 1 1-1Z' },
  { id: 'bank', title: 'Netbanking', note: 'Choose your bank', path: 'm3 8 9-5 9 5H3ZM5 11v7m7-7v7m7-7v7M3 21h18' },
  { id: 'venue', title: 'Pay at venue', note: 'Reserve without an online payment', path: 'M3 7h18v12H3V7Zm3-3h12M8 13h8M12 10v6' },
] as const;

type SandboxCheckout = {
  create: () => Promise<{ order?: { orderId: string; paise: number; proof: string; sessionId: string }; error?: string }>;
};

type DemoCheckout = {
  create: () => Promise<{ order?: { orderId: string; paise: number; proof: string; sessionId: string }; error?: string }>;
  confirm: (orderId: string, paise: number, proof: string) => Promise<{ error?: string }>;
};

type RazorpayOrder = { orderId: string; paise: number; proof: string; keyId: string };
type RazorpayCheckout = {
  create: () => Promise<{ order?: RazorpayOrder; error?: string }>;
  verify: (orderId: string, paymentId: string, signature: string, paise: number, proof: string) => Promise<{ paid: boolean }>;
};
type RazorpayWindow = Window & {
  Razorpay?: new (options: {
    key: string; order_id: string; amount: number; currency: 'INR'; name: string;
    handler: (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void;
    modal: { ondismiss: () => void };
  }) => { open: () => void };
};

async function loadRazorpay() {
  const browser = window as RazorpayWindow;
  if (!browser.Razorpay) {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    try {
      await new Promise<void>((resolve, reject) => {
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Razorpay checkout failed to load'));
        document.head.append(script);
      });
    } finally {
      script.remove();
    }
  }
  if (!browser.Razorpay) throw new Error('Razorpay checkout is unavailable');
  return browser.Razorpay;
}

type CashfreeWindow = Window & {
  Cashfree?: (config: { mode: 'sandbox' }) => {
    checkout: (options: { paymentSessionId: string; redirectTarget: '_self' | '_modal' }) => Promise<unknown>;
  };
};

const CASHFREE_SDK_URL = 'https://sdk.cashfree.com/js/v3/cashfree.js';
const SDK_BLOCKED_MESSAGE = 'The payment window could not load. An ad blocker, privacy extension or network filter may be blocking sdk.cashfree.com. Allow it or try a private window, then try again.';

class SdkLoadError extends Error {}

function injectCashfreeScript(attempt: number) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    // A retry bypasses a cached failed response
    script.src = attempt === 0 ? CASHFREE_SDK_URL : `${CASHFREE_SDK_URL}?retry=${attempt}`;
    script.async = true;
    script.onload = () => { script.remove(); resolve(); };
    script.onerror = () => { script.remove(); reject(new SdkLoadError('Cashfree SDK failed to load')); };
    document.head.append(script);
  });
}

async function loadCashfree() {
  const browser = window as CashfreeWindow;
  if (!browser.Cashfree) {
    try {
      await injectCashfreeScript(0);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await injectCashfreeScript(1);
    }
  }
  if (!browser.Cashfree) throw new SdkLoadError('Cashfree SDK is unavailable');
  return browser.Cashfree({ mode: 'sandbox' });
}

export default function PaymentPreview({ amount, total, venue, full, pending, error, onBack, onReserve, sandbox, razorpay, demo }: { amount: number; total: number; venue: string; full: boolean; pending: boolean; error: string; onBack: () => void; onReserve: () => void; sandbox?: SandboxCheckout; razorpay?: RazorpayCheckout; demo?: DemoCheckout }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [method, setMethod] = useState<string>('upi');
  const [app, setApp] = useState('Google Pay');
  const [bank, setBank] = useState('HDFC');
  const [complete, setComplete] = useState(false);
  const [opening, setOpening] = useState(false);
  const [sandboxError, setSandboxError] = useState('');
  const orderRef = useRef<Awaited<ReturnType<SandboxCheckout['create']>>['order']>(undefined);
  const [razorpayNote, setRazorpayNote] = useState('');
  const busy = pending || opening;
  const test = Boolean(sandbox || razorpay);
  useEffect(() => { ref.current?.showModal(); }, []);

  const payInSandbox = async () => {
    if (!sandbox || opening) return;
    setOpening(true);
    setSandboxError('');
    try {
      const cashfree = await loadCashfree();
      if (!orderRef.current) {
        const result = await sandbox.create();
        if (!result.order) {
          setSandboxError(result.error ?? 'Could not create a test order.');
          return;
        }
        orderRef.current = result.order;
      }
      const { orderId, paise, proof, sessionId } = orderRef.current;
      sessionStorage.setItem(sandboxOrderKey(orderId), JSON.stringify({ paise, proof }));
      await cashfree.checkout({ paymentSessionId: sessionId, redirectTarget: '_self' });
      setSandboxError('Cashfree did not open. Try again.');
    } catch (error) {
      setSandboxError(error instanceof SdkLoadError ? SDK_BLOCKED_MESSAGE : 'Could not complete Cashfree sandbox checkout. Try again.');
    } finally {
      setOpening(false);
    }
  };
  // Demo site: Cashfree test window, then the server checks the order is paid before it books the slots
  const payInDemo = async () => {
    if (!demo || opening) return;
    setOpening(true);
    setSandboxError('');
    try {
      const cashfree = await loadCashfree();
      const result = await demo.create();
      if (!result.order) {
        setSandboxError(result.error ?? 'Could not open the test payment.');
        return;
      }
      const { orderId, paise, proof, sessionId } = result.order;
      // This sheet is a modal <dialog> in the top layer, so Cashfree's window (added to the page body) would sit behind it
      // and could not be clicked. Close the sheet while the test window is open and bring it back afterwards.
      ref.current?.close();
      let outcome: { error?: { message?: string } } | undefined;
      try {
        outcome = await cashfree.checkout({ paymentSessionId: sessionId, redirectTarget: '_modal' }) as typeof outcome;
      } finally {
        if (ref.current && !ref.current.open) ref.current.showModal();
      }
      // The test window reports a closed or failed payment as a result, not as an exception
      if (outcome?.error) {
        const reason = (outcome.error.message || 'The payment was not completed').trim().replace(/[.\s]+$/, '');
        setSandboxError(/try again/i.test(reason) ? `Cashfree: ${reason}.` : `Cashfree: ${reason}. Please try again.`);
        return;
      }
      const done = await demo.confirm(orderId, paise, proof);
      if (done.error) setSandboxError(done.error);
    } catch (error) {
      console.error('demo payment failed', error);
      if (error instanceof SdkLoadError) {
        setSandboxError(SDK_BLOCKED_MESSAGE);
        return;
      }
      const reason = error instanceof Error && error.message ? ` (${error.message.slice(0, 120)})` : '';
      setSandboxError(`Could not complete the test payment${reason}. Try again.`);
    } finally {
      setOpening(false);
    }
  };

  const payWithRazorpay = async () => {
    if (!razorpay || opening) return;
    setOpening(true);
    setRazorpayNote('');
    try {
      const Razorpay = await loadRazorpay();
      const result = await razorpay.create();
      if (!result.order) {
        setRazorpayNote(result.error ?? 'Could not create a test order.');
        setOpening(false);
        return;
      }
      const { orderId, paise, proof, keyId } = result.order;
      new Razorpay({
        key: keyId, order_id: orderId, amount: paise, currency: 'INR', name: 'OYUN test checkout',
        handler: async (response) => {
          const { paid } = await razorpay.verify(orderId, response.razorpay_payment_id, response.razorpay_signature, paise, proof);
          setRazorpayNote(paid ? 'Razorpay verified the test payment. No reservation was made.' : 'Razorpay has not confirmed the test payment.');
          setOpening(false);
        },
        modal: { ondismiss: () => setOpening(false) },
      }).open();
    } catch {
      setRazorpayNote('Could not complete Razorpay test checkout. Try again.');
      setOpening(false);
    }
  };
  const due = full ? 'Full amount' : '30% advance';
  const selected = METHODS.find(item => item.id === method);
  return createPortal(<dialog ref={ref} className={styles.dialog} data-booking-checkout="true" aria-labelledby="payment-title" onCancel={e => { e.preventDefault(); if (!busy) onBack(); }}>
    <div className={styles.shell}>
      <header className={styles.header}><button type="button" disabled={busy} onClick={onBack} aria-label="Back to checkout"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m14 5-7 7 7 7" /></svg></button><b>Checkout</b><span>TEST MODE</span></header>
      <ol className={styles.steps} aria-label="Checkout steps">
        <li data-state="done"><span aria-hidden="true"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg></span>Booking details</li>
        <li data-state={complete ? 'done' : 'current'} aria-current={complete ? undefined : 'step'}><span aria-hidden="true">{complete ? <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg> : '2'}</span>Payment method</li>
        <li data-state={complete ? 'current' : 'todo'}><span aria-hidden="true">3</span>Confirmation</li>
      </ol>
      <div className={styles.body}>
        <h1 id="payment-title">{complete ? 'Preview complete' : 'Payment methods'}</h1>
        {razorpay && <section className={styles.result}>
            <p>Use Razorpay test payment details. This test does not reserve a venue.</p>
            <button type="button" className={styles.primary} disabled={busy} onClick={payWithRazorpay}>
              {opening ? 'Checking Razorpay…' : 'Pay with Razorpay test'}
            </button>
            {razorpayNote && <p role="status">{razorpayNote}</p>}
        </section>}
        {sandbox ? <section className={styles.result}>
            <p>Use Cashfree test payment details. This test does not reserve a venue.</p>
            <button type="button" className={styles.primary} disabled={busy} onClick={payInSandbox}>
              {opening ? 'Checking Cashfree…' : 'Pay with Cashfree sandbox'}
            </button>
            {sandboxError && <p role="alert" className={styles.error}>{sandboxError}</p>}
        </section> : razorpay ? null : complete ? <section className={styles.result} role="status"><ConfirmationMark /><h2>No payment was collected</h2><p>This is a payment-screen preview. Your reservation has not been confirmed.</p><button type="button" className={styles.primary} onClick={() => setComplete(false)}>Choose another method</button></section> : <>
          <fieldset className={styles.methods} disabled={busy}><legend className="sr-only">Choose a payment method</legend>{METHODS.map(item => <div className={`${styles.method} ${method === item.id ? styles.selected : ''}`} key={item.id}><label><span className={styles.methodIcon}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.path} /></svg></span><span className={styles.methodText}><b>{item.title}</b><small>{item.note}</small></span><input type="radio" name="paymentMethod" value={item.id} checked={method === item.id} onChange={() => setMethod(item.id)} /></label></div>)}</fieldset>
          {selected && <div key={selected.id} className={styles.methodBody}>
            {selected.id === 'upi' && <div className={styles.apps} aria-label="UPI apps">{['Google Pay', 'PhonePe', 'Other UPI'].map((name, i) => <button key={name} type="button" aria-pressed={app === name} onClick={() => setApp(name)}><span className={styles.appMark} data-app={i} aria-hidden="true">{['G', 'P', 'UPI'][i]}</span><span>{name}</span></button>)}</div>}
            {selected.id === 'card' && <><div className={styles.demoCard}><span>Sample card</span><b>•••• &nbsp; •••• &nbsp; •••• &nbsp; 4242</b><div><span>MM / YY</span><span>•••</span></div></div><p className={styles.smallNote}>{demo ? 'Card details are entered in the secure Cashfree test window.' : 'Card entry becomes available when online payments are connected.'}</p></>}
            {selected.id === 'bank' && <div className={styles.banks} aria-label="Bank preview">{['HDFC', 'ICICI', 'SBI', 'Axis'].map(name => <button type="button" key={name} aria-pressed={bank === name} onClick={() => setBank(name)}>{name}</button>)}</div>}
            {selected.id === 'venue' && <p className={styles.smallNote}>Reserve the slot now and pay at the venue. No online payment is collected.</p>}
          </div>}
        </>}
        {!complete && <section className={styles.order} aria-label="Order summary"><div className={styles.merchant}><span className={styles.merchantMark}>O</span><div><b>{venue}</b><span>{due}</span></div></div><dl><div><dt>Booking total</dt><dd>{rupees(total)}</dd></div><div><dt>{due}</dt><dd>{rupees(amount)}</dd></div><div><dt>Remaining at venue</dt><dd>{rupees(total - amount)}</dd></div><div className={styles.totalRow}><dt>Pay now</dt><dd>{rupees(amount)}</dd></div></dl></section>}
        {(error || sandboxError) && !sandbox && !complete && <p key={error || sandboxError} role="alert" className={styles.error}>{error || sandboxError}</p>}
      </div>
      {!test && !complete && <footer className={styles.footer}><button type="button" className={styles.primary} disabled={busy} onClick={() => method === 'venue' ? onReserve() : demo ? payInDemo() : setComplete(true)}>{pending || (demo && opening) ? <OyunLoader compact label={demo && opening ? 'Processing test payment…' : 'Confirming booking…'} /> : method === 'venue' ? 'Confirm reservation' : demo ? `Pay ${rupees(amount)} (test)` : 'Continue'}</button><p>{method === 'venue' ? 'No online payment will be collected.' : 'Test checkout · No money will be collected.'}</p></footer>}
    </div>
  </dialog>, document.body);
}
