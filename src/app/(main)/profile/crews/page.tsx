import { connection } from 'next/server';
import Link from 'next/link';
import { canCreateCrew, crewDatabase, crewsPath, requireCrewAccount } from '@/modules/web/backend/crew-access';
import { createCrew } from '@/modules/web/backend/crew-actions';
import styles from '@/modules/web/frontend/main/profile/Account.module.css';

export default async function CrewsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await connection(); // Account pages are rendered per request, never prebuilt.
  const accountId = await requireCrewAccount();
  const { error: formError } = await searchParams;
  const { data, error } = await crewDatabase().from('player_crews')
    .select('id,name,player_crew_members!inner(account_id)').eq('player_crew_members.account_id', accountId).order('name');
  if (error) throw error;

  return <>
    <Link href="/profile">Back to Profile</Link>
    <h1 className={styles.pageTitle}>My Crew</h1>
    <section className={styles.card}>
      <h2>Your crews</h2>
      {data.length ? <ul className={styles.rows}>{data.map(crew => <li key={crew.id}><Link className={styles.row} href={`${crewsPath}/${crew.id}`}>{crew.name}</Link></li>)}</ul>
        : <p>Use an invite from your captain to join a crew.</p>}
    </section>
    {canCreateCrew(accountId) && <section className={styles.card}>
      <h2>Create a crew</h2>
      <form className={styles.editForm} action={createCrew}>
        <label htmlFor="crew-name">Crew name</label>
        <input className={styles.input} id="crew-name" name="name" minLength={2} maxLength={80} required />
        {formError === 'name' && <p role="alert" className={styles.error}>Enter a crew name between 2 and 80 characters.</p>}
        <div className={styles.editActions}><button className={styles.primaryBtn}>Create crew</button></div>
      </form>
    </section>}
  </>;
}
