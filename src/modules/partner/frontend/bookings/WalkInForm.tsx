'use client';

import { useEffect, useState } from 'react';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { dash } from '@/modules/shared/frontend/dash/ui';
import { createWalkIn, getWalkInSlots } from '@/modules/partner/backend/partner-actions';
import type { AddOn, Slot } from '@/modules/shared/database/types';
import styles from './WalkInForm.module.css';

interface WalkInFormProps {
  turfId: string;
  today: string;
  maxDate: string;
  addOns: AddOn[];
  hour?: number; // already chosen by tapping a free hour today, so date and time are not asked again
}

export default function WalkInForm({ turfId, today, maxDate, addOns, hour }: WalkInFormProps) {
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getWalkInSlots(date)
      .then((s) => {
        if (!cancelled) setSlots(s);
      })
      .catch(() => {
        if (!cancelled) setSlots([]); // never leave the picker on "Loading…"
      });
    return () => {
      cancelled = true;
    };
  }, [turfId, date, version]); // turfId: reload when the owner switches turf

  const available = (slots ?? []).filter((s) => s.available);
  const chosen = available.find((s) => s.hour === hour);

  return (
    <ActionForm
      action={async (prev, fd) => {
        const res = await createWalkIn(prev, fd);
        setVersion((v) => v + 1); // refresh slot list
        return res;
      }}
      resetOnSuccess
    >
      {hour !== undefined && (
        <p className={styles.picked} aria-live="polite">
          <input type="hidden" name="date" value={today} />
          <input type="hidden" name="hour" value={hour} />
          <span>Today</span>
          <strong>{chosen?.label ?? (slots === null ? 'Loading…' : 'This hour is no longer free')}</strong>
          {chosen && <b>₹{chosen.price}</b>}
        </p>
      )}
      <div className={styles.who}>
        <label className={dash.field}>
          <span className={dash.label}>Customer name</span>
          <input name="name" required className={dash.input} placeholder="e.g. Rahul" />
        </label>
        <label className={dash.field}>
          <span className={dash.label}>Mobile number</span>
          <input name="phone" required inputMode="numeric" className={dash.input} placeholder="10 digits" />
        </label>
        {hour === undefined && (
          <label className={dash.field}>
            <span className={dash.label}>Date</span>
            <input name="date" type="date" required min={today} max={maxDate} value={date} onChange={(e) => setDate(e.target.value)} className={dash.input} />
          </label>
        )}
      </div>
      {hour === undefined && <fieldset className={styles.group}>
        <legend className={dash.label}>Pick a time</legend>
        {slots === null && <p className={dash.muted}>Loading…</p>}
        {slots !== null && available.length === 0 && <p className={dash.muted}>No free slots on this day.</p>}
        <div className={styles.slots}>
          {available.map((s, i) => (
            <label key={`${date}-${s.hour}`} className={styles.chip}>
              <input type="radio" name="hour" value={s.hour} required defaultChecked={i === 0} />
              <strong>{s.label.split(' – ')[0]}</strong>
              <span>₹{s.price}</span>
            </label>
          ))}
        </div>
      </fieldset>}
      <fieldset className={styles.group}>
        <legend className={dash.label}>Payment collected</legend>
        <div className={styles.pay}>
          {[['cash', 'Cash'], ['upi', 'UPI'], ['unpaid', 'Unpaid']].map(([value, label]) => (
            <label key={value} className={styles.chip}>
              <input type="radio" name="paymentMode" value={value} defaultChecked={value === 'cash'} />
              <strong>{label}</strong>
            </label>
          ))}
        </div>
      </fieldset>
      {addOns.length > 0 && (
        <div className={dash.formGrid}>
          {addOns.map((a) => (
            <label key={a.id} className={dash.field}>
              <span className={dash.label}>{a.name} (₹{a.price})</span>
              <input name={`addon_${a.id}`} type="number" min={0} max={20} defaultValue={0} className={dash.input} />
            </label>
          ))}
        </div>
      )}
      <button type="submit" className={`${dash.btn} ${styles.book}`} disabled={hour === undefined ? available.length === 0 : !chosen}>Create walk-in booking</button>
      <p className={`${dash.muted} ${styles.note}`}>Walk-ins use your normal dynamic prices; online offers don&apos;t apply.</p>
    </ActionForm>
  );
}
