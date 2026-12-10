import Link from 'next/link';
import { crewDevSessionPath, isLocalCrewRequest } from '@/modules/web/backend/crew-access';
import type { Metadata } from 'next';
import styles from '@/modules/web/frontend/main/profile/Account.module.css';

export const metadata: Metadata = {
  title: 'My Crew',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function CrewLayout({ children }: { children: React.ReactNode }) {
  return <div className={`container ${styles.page}`}><div className={styles.groups}>{await isLocalCrewRequest() && <Link href={crewDevSessionPath}>Switch local test player</Link>}{children}</div></div>;
}
