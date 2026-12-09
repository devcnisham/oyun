import { connection } from 'next/server';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { crewDevCookie, crewsPath, isLocalCrewRequest } from '@/modules/web/backend/crew-access';
import styles from '@/modules/web/frontend/main/profile/Account.module.css';

function crewReturnPath(value: string | undefined) {
  return typeof value === 'string' && (value === crewsPath || value.startsWith(`${crewsPath}/`)) && !/[\\\x00-\x1f]/.test(value) ? value : crewsPath;
}

async function chooseLocalPlayer(returnTo: string, form: FormData) {
  'use server';
  if (!(await isLocalCrewRequest())) notFound();
  const role = form.get('role');
  if (role !== 'captain' && role !== 'member') notFound();
  (await cookies()).set(crewDevCookie, role, { path: '/', httpOnly: true, sameSite: 'lax' });
  redirect(crewReturnPath(returnTo));
}

export default async function CrewDevSession({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  await connection(); // Account pages are rendered per request, never prebuilt.
  if (!(await isLocalCrewRequest())) notFound();
  const returnTo = crewReturnPath((await searchParams).returnTo);
  const role = (await cookies()).get(crewDevCookie)?.value;
  return <section className={styles.card}>
    <h1 className={styles.pageTitle}>My Crew local test players</h1>
    <p>{role === 'captain' ? 'You are Local Captain.' : role === 'member' ? 'You are Local Member.' : 'Choose a test player.'}</p>
    <form className={styles.authRow} action={chooseLocalPlayer.bind(null, returnTo)}>
      <button className={styles.primaryBtn} name="role" value="captain">Continue as captain</button>
      <button className={styles.ghostBtn} name="role" value="member">Continue as member</button>
    </form>
  </section>;
}
