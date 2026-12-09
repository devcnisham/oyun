import { connection } from 'next/server';
import Link from 'next/link';
import { crewsPath, requireCrewAccount } from '@/modules/web/backend/crew-access';
import { joinCrew } from '@/modules/web/backend/crew-actions';
import styles from '@/modules/web/frontend/main/profile/Account.module.css';

export default async function CrewJoinPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  await connection(); // Account pages are rendered per request, never prebuilt.
  const { invite } = await searchParams;
  const token = typeof invite === 'string' && /^[a-f0-9]{64}$/.test(invite) ? invite : null;
  await requireCrewAccount(token ? `${crewsPath}/join?invite=${token}` : `${crewsPath}/join`);

  return <>
    <Link href={crewsPath}>Back to My Crew</Link>
    <h1 className={styles.pageTitle}>Join a crew</h1>
    <section className={styles.card}>
      {token ? <form action={joinCrew.bind(null, token)}><button className={styles.primaryBtn}>Accept invite</button></form>
        : <p>This invite is invalid, expired, or already used. Ask your captain for a new link.</p>}
    </section>
  </>;
}
