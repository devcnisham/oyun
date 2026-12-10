import type { Metadata } from 'next';
import Image from 'next/image';
import BrandMark from '@/modules/shared/frontend/BrandMark';
import { LAUNCH_DATE_LABEL } from '@/modules/shared/backend/hosts';
import Countdown from '@/modules/web/frontend/launch/countdown/Countdown';
import { ogBase } from '@/modules/web/lib/seo';
import { SITE_CITY } from '@/modules/web/lib/site';
import { SPORTS } from '@/modules/web/lib/sports';
import styles from './page.module.css';

const description = `OYUN launches on ${LAUNCH_DATE_LABEL}. Find sports venues in ${SITE_CITY}, see which slots are free, and book your next game online.`;

export const metadata: Metadata = {
  title: 'Coming soon',
  description,
  alternates: { canonical: '/countdown' },
  openGraph: { ...ogBase('/countdown'), title: 'OYUN is coming soon', description },
};

export default function CountdownPage() {
  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <div className={styles.brand}><BrandMark size={48} shadow={false} /> OYUN</div>
        <section className={styles.intro} aria-labelledby="launch-title">
          <h1 id="launch-title" className={styles.title}>
            <span>Coming</span>{' '}<span>soon.</span>
          </h1>
          <p className={styles.description}>
            Find sports venues in {SITE_CITY}, see which slots are free, and book your next game online.
          </p>
          <Countdown />
        </section>
        <section className={styles.sports} aria-labelledby="launch-sports">
          <h2 id="launch-sports">Sports on OYUN</h2>
          <ul>
            {SPORTS.map((sport) => (
              <li key={sport.value}>
                <span className={styles.sportImage}>
                  <Image src={sport.image} alt="" fill sizes="(max-width: 360px) 27vw, (max-width: 720px) 18vw, 120px" />
                </span>
                <span>{sport.label}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className={styles.photo} aria-hidden="true" />
    </main>
  );
}
