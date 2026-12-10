'use client';

import { useActionState, useState } from 'react';
import { createCrewInvite } from '@/modules/web/backend/crew-actions';
import crewStyles from './Crew.module.css';
import styles from './Account.module.css';

export default function CrewInvite({ id }: { id: string }) {
  const [state, action, pending] = useActionState(async () => {
    const result = await createCrewInvite(id);
    return result.url ? { url: new URL(result.url, window.location.origin).href } : result;
  }, {});
  const [copyResult, setCopyResult] = useState<{ url: string; text: string }>();

  async function copyInvite() {
    if (!state.url) return;
    try {
      await navigator.clipboard.writeText(state.url);
      setCopyResult({ url: state.url, text: 'Invite link copied.' });
    } catch {
      setCopyResult({ url: state.url, text: 'Select the invite link to copy it manually.' });
    }
  }

  return <form className={crewStyles.invite} action={action}>
    <button className={styles.primaryBtn} disabled={pending}>{pending ? 'Creating invite…' : 'Create invite link'}</button>
    {state.error && <p role="alert">{state.error}</p>}
    {state.url && <>
      <label htmlFor="crew-invite">Single-use link · Expires in seven days</label>
      <div className={crewStyles.inviteActions}>
        <input className={`${styles.input} ${crewStyles.inviteField}`} id="crew-invite" readOnly value={state.url} onFocus={event => event.currentTarget.select()} />
        <button className={styles.ghostBtn} type="button" onClick={copyInvite}>Copy link</button>
      </div>
      <p className={crewStyles.muted} role="status">{copyResult && copyResult.url === state.url ? copyResult.text : ''}</p>
    </>}
  </form>;
}
