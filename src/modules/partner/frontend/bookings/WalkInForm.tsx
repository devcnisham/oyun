'use client';

import { useEffect, useState } from 'react';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { dash } from '@/modules/shared/frontend/dash/ui';
import { createWalkIn, getWalkInSlots } from '@/modules/partner/backend/partner-actions';
import type { SpaceSlots } from '@/modules/partner/database/day-plan';
import { formatDate } from '@/modules/shared/lib/time';
import type { AddOn } from '@/modules/shared/database/types';
import { deskDone } from '@/modules/partner/frontend/DeskToast';
import styles from './WalkInForm.module.css';

interface WalkInFormProps {
  turfId: string;
  today: string;
  maxDate: string;
  addOns: AddOn[];
  hour?: number; // already chosen by tapping a free hour, so date and time are not asked again
  onBooked?: () => void;
  day?: string; // the day of that hour; missing means today
}

export default function WalkInForm({ turfId, today, maxDate, addOns, hour, day, onBooked }: WalkInFormProps) {
  const [date, setDate] = useState(day ?? today);
  const [spaces, setSpaces] = useState<SpaceSlots[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getWalkInSlots(date)
      .then((s) => {
        if (!cancelled) setSpaces(s);
      })
      .catch(() => {
        if (!cancelled) setSpaces([]); // never leave the picker on "Loading…"
      });
    return () => {
      cancelled = true;
    };
  }, [turfId, date, version]); // turfId: reload when the owner switches turf

  // A court is open when it has the tapped hour free, or any hour when none was tapped
  const isOpen = (s: SpaceSlots) => s.slots.some((slot) => slot.available && (hour === undefined || slot.hour === hour));
  const loading = spaces === null;
  const space = spaces?.find((s) => s.value === picked && isOpen(s)) ?? spaces?.find(isOpen) ?? spaces?.[0];
  const available = (space?.slots ?? []).filter((s) => s.available);
  const chosen = available.find((s) => s.hour === hour);

  return (
    <ActionForm
      action={async (prev, fd) => {
        const res = await createWalkIn(prev, fd);
        if (res?.ok && hour !== undefined) {
          // The hour was tapped and is now taken: nothing left to do here, so confirm it on the page behind
          deskDone(res.ok);
          onBooked?.();
        }
        setVersion((v) => v + 1); // refresh slot list
        return res;
      }}
      resetOnSuccess
    >
      {hour !== undefined && (
        <p className={styles.picked} aria-live="polite">
          <input type="hidden" name="date" value={date} />
          <input type="hidden" name="hour" value={hour} />
          <span>{date === today ? 'Today' : formatDate(date)}</span>
          <strong>{chosen?.label ?? (loading ? 'Loading…' : 'This hour is no longer free')}</strong>
          {chosen && <b>₹{chosen.price}</b>}
        </p>
      )}
      {(spaces?.length ?? 0) > 1 && (
        <fieldset className={styles.group}>
          <legend className={dash.label}>Court</legend>
          <div className={styles.courts}>
            {spaces!.map((s) => (
              <label key={s.value} className={styles.chip} data-full={!isOpen(s) || undefined}>
                <input type="radio" name="space" value={s.value} required checked={space?.value === s.value} disabled={!isOpen(s)} onChange={() => setPicked(s.value)} />
                <strong>{s.label}</strong>
                <span>{isOpen(s) ? hour === undefined ? 'Free' : `₹${s.slots.find((slot) => slot.hour === hour)!.price}` : 'Taken'}</span>
              </label>
            ))}
          </div>
        </fieldset>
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
        {loading && <p className={dash.muted}>Loading…</p>}
        {!loading && available.length === 0 && <p className={dash.muted}>No free slots on this day.</p>}
        <div className={styles.slots}>
          {available.map((s, i) => (
            <label key={`${date}-${space?.value}-${s.hour}`} className={styles.chip}>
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
