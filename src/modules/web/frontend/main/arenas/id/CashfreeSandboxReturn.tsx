'use client';

import { useEffect, useState } from 'react';
import { checkCashfreeSandbox } from '@/modules/web/backend/booking-actions';

export function sandboxOrderKey(orderId: string) {
  return `oyun_cashfree_sandbox:${orderId}`;
}

async function verifyReturn() {
  const orderId = new URL(window.location.href).searchParams.get('cashfree_order');
  if (!orderId || !/^oyun_test_[a-f0-9-]{36}$/.test(orderId)) return null;
  try {
    const saved = sessionStorage.getItem(sandboxOrderKey(orderId));
    if (!saved) return 'Open this return page in the tab that started the Cashfree payment.';
    const { paise, proof } = JSON.parse(saved);
    const { paid } = await checkCashfreeSandbox(orderId, paise, proof);
    return paid
      ? 'Cashfree verified the test payment. No reservation was made.'
      : 'Cashfree has not confirmed the test payment. Reload to check again.';
  } catch {
    return 'Could not check the Cashfree test payment. Reload to try again.';
  }
}

export default function CashfreeSandboxReturn() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    verifyReturn().then((result) => {
      if (active) setMessage(result);
    });
    return () => { active = false; };
  }, []);
  return message && <p role="status">{message}</p>;
}
