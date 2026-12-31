'use client';

import { useId, useRef } from 'react';
import { blockSlot } from '@/modules/partner/backend/partner-actions';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import { dash } from '@/modules/shared/frontend/dash/ui';
import styles from './SettingsPopup.module.css';

const slotsPath = '/partner/slots';

export default function BlockSlotPopup({ className, today, slots, courts }: {
  className: string;
  today: string;
  slots: { hour: number; label: string }[];
  courts: { id: string; name: string }[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <a href={slotsPath} className={className} aria-haspopup="dialog" onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.current) return;
        event.preventDefault();
        dialog.current.showModal();
      }}>
        <NavIcon name="lock" size={16} /> Block Slot
      </a>
      <dialog ref={dialog} className={`${styles.popup} ${styles.narrow}`} aria-labelledby={titleId}
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <div className={styles.body}>
          <button type="button" className={styles.close} aria-label="Close" onClick={() => dialog.current?.close()}>
            <NavIcon name="close" size={18} />
          </button>
          <h2 id={titleId} className={styles.title}>Block Slot</h2>
          <a href={slotsPath} className={`${dash.btn} ${dash.btnSecondary}`}>
            Open Slots page <NavIcon name="arrowRight" size={16} />
          </a>
          <ActionForm action={blockSlot} resetOnSuccess>
            <label>Date <input className={dash.input} name="date" type="date" min={today} defaultValue={today} required /></label>
            <label>Slot <select className={dash.input} name="hour" defaultValue="" required>
              <option value="" disabled>Select a time</option>
              {slots.map(slot => <option value={slot.hour} key={slot.hour}>{slot.label}</option>)}
            </select></label>
            {courts.length > 0 && (
              <label>Where <select className={dash.input} name="courtId" defaultValue="">
                <option value="">Whole venue</option>
                {courts.map(court => <option value={court.id} key={court.id}>{court.name}</option>)}
              </select></label>
            )}
            <label>Reason <input className={dash.input} name="reason" maxLength={120} required /></label>
            <button type="submit" className={dash.btn}>Confirm block</button>
          </ActionForm>
        </div>
      </dialog>
    </>
  );
}
