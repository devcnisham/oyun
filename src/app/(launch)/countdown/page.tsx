import type { Metadata, Viewport } from 'next';
import Image from 'next/image';
import BrandMark from '@/modules/shared/frontend/BrandMark';
import { LAUNCH_DATE_LABEL } from '@/modules/shared/backend/hosts';
import Countdown from '@/modules/web/frontend/launch/countdown/Countdown';
import { isIndexableTurf, ogBase } from '@/modules/web/lib/seo';
import { listPublicTurfs } from '@/modules/web/database/queries';
import { SPORTS } from '@/modules/web/lib/sports';
import HeroNames from '../landing/HeroNames';
import { heroVenues } from '../landing/hero-venues';
import RotatingWord from '../landing/RotatingWord';
import styles from './page.module.css';

const intro = 'Find sports venues, see which slots are free, and book your next game online.';
const description = `OYUN launches on ${LAUNCH_DATE_LABEL}. ${intro}`;

export const metadata: Metadata = {
  title: 'Coming soon',
  description,
  alternates: { canonical: '/countdown' },
  openGraph: { ...ogBase('/countdown'), title: 'OYUN is coming soon', description },
};

export const revalidate = 60;

// Phone status bar and browser bar in the same charcoal as the page
export const viewport: Viewport = { themeColor: '#141414' };

export default async function CountdownPage() {
  // This is the page everyone sees before launch, so it must still render if the venue list cannot be read.
  const turfs = (await listPublicTurfs().catch(() => [])).filter(isIndexableTurf);

  return (
    <main className={styles.page}>
      <div className={styles.brand}><BrandMark size={48} shadow={false} /> OYUN</div>
      <section className={styles.intro} aria-labelledby="launch-title">
        <h1 id="launch-title" className={styles.title}>
          <span>Coming</span>{' '}<span>soon.</span>
        </h1>
        <p className={styles.rotating}>Find your <span className={styles.rotatingMask}><RotatingWord words={['pitch.', 'court.', 'turf.', 'game.']} /></span></p>
        <Countdown />
      </section>
      <div className={styles.photo} aria-hidden="true" />
      {/* Not links: venue pages redirect back here until launch */}
      {turfs.length > 0 && <div className={styles.venueNames}><HeroNames venues={heroVenues(turfs)} linked={false} /></div>}
      <section className={styles.sports} aria-labelledby="launch-sports">
        <h2 id="launch-sports">Sports on OYUN</h2>
        <ul>
          {SPORTS.filter((sport) => sport.value !== 'Padel').map((sport) => (
            <li key={sport.value}>
              <span className={styles.sportImage}>
                <Image src={sport.image} alt="" fill sizes="(max-width: 480px) 30vw, (max-width: 820px) 19vw, 120px" />
              </span>
              <span>{sport.label}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
