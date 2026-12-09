'use client';

import { useId, useRef, useState } from 'react';
import ProfileIcon from '@/modules/web/frontend/main/profile/ProfileIcon';
import styles from './MyBookings.module.css';

export default function BookingInvite({ venueId, venueName, area, date, time }: {
  venueId: string; venueName: string; area: string; date: string; time: string;
}) {
  const panelId = useId();
  const messageField = useRef<HTMLTextAreaElement>(null);
  const [venueUrl, setVenueUrl] = useState('');
  const [canShare, setCanShare] = useState(false);
  const [feedback, setFeedback] = useState('');
  const venue = [venueName, area].filter(Boolean).join(' · ');
  const text = `Join my game at ${venue} on ${date}, ${time} IST.`;
  const message = `${text}\n${venueUrl}`;

  function toggleInvite() {
    setFeedback('');
    setCanShare(typeof navigator.share === 'function');
    setVenueUrl(venueUrl ? '' : new URL(`/arenas/${encodeURIComponent(venueId)}`, window.location.origin).href);
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(message);
      setFeedback('Invite copied.');
    } catch {
      messageField.current?.focus();
      messageField.current?.select();
      setFeedback('Invite selected. Use your device’s Copy command.');
    }
  }

  async function shareInvite() {
    try {
      await navigator.share({ title: 'Join my game on OYUN', text, url: venueUrl });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setFeedback('Sharing is unavailable. You can copy the invite instead.');
      }
    }
  }

  return <>
    <button type="button" className={`${styles.secondary} ${styles.inviteButton}`} aria-expanded={Boolean(venueUrl)}
      aria-controls={panelId} onClick={toggleInvite}>
      <ProfileIcon name="user" /> Invite players
    </button>
    <div id={panelId} className={styles.invitePanel} hidden={!venueUrl}>
      {venueUrl && <>
        <label htmlFor={`${panelId}-message`}>Game invite</label>
        <textarea id={`${panelId}-message`} ref={messageField} readOnly rows={4} value={message}
          onFocus={event => event.currentTarget.select()} />
        <div className={styles.inviteActions}>
          {canShare && <button type="button" className={styles.cta} onClick={shareInvite}>Share invite</button>}
          <button type="button" className={styles.secondary} onClick={copyInvite}>Copy invite</button>
        </div>
        <p role="status">{feedback}</p>
      </>}
    </div>
  </>;
}
