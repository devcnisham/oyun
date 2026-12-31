import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import BrandMark from '@/modules/shared/frontend/BrandMark';
import { LAUNCH_DATE_LABEL } from '@/modules/shared/backend/hosts';
import Countdown from '@/modules/web/frontend/launch/countdown/Countdown';
import { isIndexableTurf, ogBase } from '@/modules/web/lib/seo';
import { getSettings, listPublicTurfs } from '@/modules/web/database/queries';
import CookieSettingsLink from '@/modules/web/frontend/consent/CookieSettingsLink';
import HeroNames from '../landing/HeroNames';
import { heroVenues } from '../landing/hero-venues';
import RotatingWord from '../landing/RotatingWord';
import RisingWordmark from './RisingWordmark';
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
  const supportEmail = (await getSettings().catch(() => null))?.supportEmail;

  return (
    <>
    <main className={styles.page}>
      <div className={styles.top}>
        <div className={styles.brand}><BrandMark size={48} shadow={false} /> OYUN</div>
        <Link href="/lets-partner" prefetch={false} className={styles.partner}>Partner with us</Link>
      </div>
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
    </main>
    {/* Below the first screen: logo, guide and support links, copyright line and the big wordmark */}
    <footer className={styles.footer}>
      <div className={styles.footerTop}>
        <div className={styles.footerLogo}>
          <BrandMark size={48} shadow={false} />
          <span><strong>OYUN</strong><small>PLAY BEYOND.</small></span>
        </div>
        <div className={styles.linkGroups}>
        <nav className={styles.support} aria-label="Guides and highlights">
          <h2>Guides &amp; Highlights</h2>
          <ul>
            <li><Link href="/blog" prefetch={false}>Blog</Link></li>
            <li><Link href="/news" prefetch={false}>News &amp; events</Link></li>
            <li><Link href="/about" prefetch={false}>About us</Link></li>
            <li><Link href="/guides" prefetch={false}>Sports guides &amp; rules</Link></li>
          </ul>
        </nav>
        <nav className={styles.support} aria-label="Support">
          <h2>Support</h2>
          <ul>
            {supportEmail && <li><a href={`mailto:${supportEmail}`}>Contact us</a></li>}
            <li><Link href="/faq" prefetch={false}>FAQ</Link></li>
            <li><Link href="/privacy" prefetch={false}>Privacy policy</Link></li>
            <li><Link href="/terms" prefetch={false}>Terms &amp; conditions</Link></li>
            <li><CookieSettingsLink className={styles.cookieButton} /></li>
          </ul>
        </nav>
        </div>
      </div>
      <div className={styles.copyright}>
        <p>© {new Date().getFullYear()} OYUN</p>
        <p>All rights reserved.</p>
      </div>
      <RisingWordmark />
    </footer>
    </>
  );
}
