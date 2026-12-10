'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CrewLiveSnapshot, CrewMemberSummary, CrewRsvpCounts, CrewRsvpStatus } from '@/modules/web/lib/crew-rsvp';
import styles from './Crew.module.css';
import accountStyles from './Account.module.css';

const CrewLiveContext = createContext<CrewLiveSnapshot | null>(null);

export function CrewLive({ crewId, enabled, children }: { crewId: string; enabled: boolean; children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<CrewLiveSnapshot | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    let request: AbortController | undefined;
    let stopped = false;

    async function update() {
      if (request || stopped || document.hidden) return;
      request = new AbortController();
      let delay = 2000;
      try {
        const response = await fetch(`/profile/crews/${crewId}/live`, {
          cache: 'no-store', redirect: 'manual', signal: request.signal,
        });
        if ([401, 403, 404].includes(response.status) || response.type === 'opaqueredirect') {
          stopped = true;
          return;
        }
        if (!response.ok) throw new Error('Could not load crew updates');
        const latest: CrewLiveSnapshot = await response.json();
        if (!stopped) setSnapshot(latest);
      } catch {
        delay = 5000;
      } finally {
        request = undefined;
        if (!stopped && !document.hidden) timer = window.setTimeout(update, delay);
      }
    }

    function resume() {
      window.clearTimeout(timer);
      if (!document.hidden) void update();
    }

    document.addEventListener('visibilitychange', resume);
    void update();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      request?.abort();
      document.removeEventListener('visibilitychange', resume);
    };
  }, [crewId, enabled]);

  return <CrewLiveContext.Provider value={snapshot}>{children}</CrewLiveContext.Provider>;
}

export function CrewRsvpTotals({ gameId, initial }: { gameId: string; initial: CrewRsvpCounts }) {
  const counts = useContext(CrewLiveContext)?.totals[gameId] ?? initial;
  return <ul className={styles.totals} aria-label="RSVP totals" aria-live="polite" aria-atomic="true">
    {(['in', 'maybe', 'out', 'pending'] as const).map(response => <li key={response}><strong>{counts[response]}</strong> {response}</li>)}
  </ul>;
}


export function CrewMemberCount({ initial, captain }: { initial: number; captain: boolean }) {
  const count = useContext(CrewLiveContext)?.members.length ?? initial;
  return <p className={styles.muted}>{count} {count === 1 ? 'member' : 'members'} · {captain ? 'Captain' : 'Member'}</p>;
}

function memberInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
}

export function CrewMemberAvatars({ initial }: { initial: CrewMemberSummary[] }) {
  const members = useContext(CrewLiveContext)?.members ?? initial;
  return <div className={styles.avatars} aria-hidden="true">
    {members.slice(0, 5).map((member, index) => <span className={styles.crewAvatar} key={index}>{memberInitials(member.name)}</span>)}
    {members.length > 5 && <span className={styles.crewAvatar}>+{members.length - 5}</span>}
  </div>;
}

const rsvpLabels: Record<CrewRsvpStatus, string> = { in: 'In', maybe: 'Maybe', out: 'Out', pending: 'Pending' };

export function CrewMemberList({ initial, games, initialResponses }: {
  initial: CrewMemberSummary[];
  games: { id: string; label: string }[];
  initialResponses: CrewLiveSnapshot['responses'];
}) {
  const snapshot = useContext(CrewLiveContext);
  const [selectedGame, setSelectedGame] = useState('');
  const game = games.find(option => option.id === selectedGame) ?? games[0];
  const members = snapshot?.members ?? initial;
  const responses = game && (snapshot ? snapshot.responses[game.id] : initialResponses[game.id]);

  return <>
    <h2 id="crew-members">Members ({members.length})</h2>
    {games.length > 1 && <label className={styles.rosterGame}>
      RSVP game
      <select className={accountStyles.input} value={game?.id ?? ''} onChange={event => setSelectedGame(event.target.value)}>
        {games.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
    </label>}
    {games.length === 1 && <p className={styles.rosterGame}>RSVPs for {game.label}</p>}
    <ul className={accountStyles.rows} aria-labelledby="crew-members" aria-live="polite">
      {members.map((member, index) => <li key={JSON.stringify([member.name, member.captain, index])}>
        <div className={`${accountStyles.row} ${styles.rosterRow}`}>
          <span className={styles.crewAvatar} aria-hidden="true">{memberInitials(member.name)}</span>
          <strong>{member.name}</strong>
          {member.captain && <span className={styles.badge}>Captain</span>}
          {responses && <span className={`${styles.badge} ${styles.rosterStatus}`} data-rsvp={responses[index] ?? 'pending'}>{rsvpLabels[responses[index] ?? 'pending']}</span>}
        </div>
      </li>)}
    </ul>
  </>;
}
