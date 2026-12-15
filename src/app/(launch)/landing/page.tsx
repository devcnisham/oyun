import { Fragment } from 'react';
import Footer from '@/modules/web/frontend/Footer';
import { listPublicTurfs } from '@/modules/web/database/queries';
import { getSettings } from '@/modules/web/database/queries';
import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { isIndexableTurf, ogBase } from '@/modules/web/lib/seo';
import JsonLd from '@/modules/web/frontend/JsonLd';
import { organizationSchema, websiteSchema } from '@/modules/web/lib/schema';
import { absoluteUrl, SITE_CITY } from '@/modules/web/lib/site';
import styles from './landing.module.css';
import TransitionLink, { BrowseLink } from './TransitionLink';
import { demoMode } from '@/modules/shared/backend/demo';
import HeroNames from './HeroNames';
import { heroVenues } from './hero-venues';
import RotatingWord from './RotatingWord';
import SmoothScroll from './SmoothScroll';

export const revalidate = 60;

// Phone status bar and browser bar in the footer's charcoal
export const viewport: Viewport = { themeColor: '#141414' };

const title = 'OYUN Turf Booking in Mangalore | Football & Box Cricket';
const description = 'Book turfs and courts in Mangalore online for football, box cricket, badminton and pickleball. Compare prices, see open slots and book with OYUN.';
export const metadata: Metadata = {
  title: { absolute: title }, description,
  alternates: { canonical: '/' },
  openGraph: { ...ogBase('/'), title, description },
};

// Each headline word rises out of its own mask, one after another. CSS only, so it runs before any script loads.
const revealWords = (line: string, start: number) => line.split(' ').map((word, i) => <Fragment key={word}>
  {i > 0 && ' '}<span className={styles.word}><span style={{ animationDelay: `${(start + i) * 110}ms` }}>{word}</span></span>
</Fragment>);

export default async function LandingPage() {
  const [settings, turfs] = await Promise.all([getSettings(), listPublicTurfs()]);
  const listed = turfs.filter(isIndexableTurf);
  const venueList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Turfs and courts in ${SITE_CITY}`,
    itemListElement: listed.map((turf, i) => ({ '@type': 'ListItem', position: i + 1, name: turf.name, url: absoluteUrl(`/arenas/${turf.id}`) })),
  };
  const picks = [...turfs].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured)).slice(0, 4);
  return <div className={styles.page} data-marketing-landing>
    <SmoothScroll />
    <JsonLd data={[organizationSchema(settings.supportEmail, settings.supportPhone), websiteSchema(), venueList]} />
    <header className={styles.header}>
      <Link prefetch={false} href="/" className={styles.brand} aria-label="OYUN home"><Image src="/oyun-icon.svg" width={36} height={36} alt="" /><span>OYUN</span></Link>
      <nav aria-label="Landing navigation"><Link prefetch={false} href="/about">About us</Link><TransitionLink href="/lets-partner">Partner</TransitionLink><BrowseLink demo={demoMode()} className={styles.button} /></nav>
    </header>
    <main id="main">
      {/* Start the hero download before the markup that uses it is parsed: one preload per picture source that a browser can pick */}
      <link rel="preload" as="image" type="image/avif" media="(max-width: 480px)" imageSrcSet="/landing/night-football-mobile-480.avif 480w, /landing/night-football-mobile-768.avif 768w" imageSizes="100vw" fetchPriority="high" />
      <link rel="preload" as="image" type="image/avif" media="(min-width: 481px)" imageSrcSet="/landing/night-football-640.avif 640w, /landing/night-football-960.avif 960w, /landing/night-football-1440.avif 1440w, /landing/night-football-2200.avif 2200w" imageSizes="(max-width: 1440px) 100vw, 1440px" fetchPriority="high" />
      <section className={styles.hero} aria-labelledby="landing-title">
        <picture>
          <source media="(max-width: 480px)" type="image/avif" srcSet="/landing/night-football-mobile-480.avif 480w, /landing/night-football-mobile-768.avif 768w" sizes="100vw" />
          <source media="(max-width: 480px)" type="image/webp" srcSet="/landing/night-football-mobile-480.webp 480w, /landing/night-football-mobile-768.webp 768w" sizes="100vw" />
          <source type="image/avif" srcSet="/landing/night-football-640.avif 640w, /landing/night-football-960.avif 960w, /landing/night-football-1440.avif 1440w, /landing/night-football-2200.avif 2200w" sizes="(max-width: 1440px) 100vw, 1440px" />
          <source type="image/webp" srcSet="/landing/night-football-640.webp 640w, /landing/night-football-960.webp 960w, /landing/night-football-1440.webp 1440w, /landing/night-football-2200.webp 2200w" sizes="(max-width: 1440px) 100vw, 1440px" />
          <Image src="/landing/night-football.jpg" alt="An aerial view of a floodlit football pitch at night" fill unoptimized loading="eager" fetchPriority="high" className={styles.heroPhoto} />
        </picture>
        <div className={styles.heroContent}><h1 id="landing-title"><span className={styles.mobileTitle}>Find your pitch.<br /><em>Play your way.</em></span><span className={styles.animatedTitle}>{revealWords('Find your', 0)}{' '}<span className={`${styles.word} ${styles.rotatorMask}`}><span style={{ animationDelay: '220ms' }}><RotatingWord words={['pitch.', 'court.', 'turf.', 'game.']} /></span></span><br /><em>{revealWords('Play your way.', 3)}</em></span></h1><div className={styles.actions}><BrowseLink demo={demoMode()} className={styles.lightButton} /><TransitionLink href="/lets-partner" className={styles.outlineButton}>Partner</TransitionLink></div></div>
        <HeroNames venues={heroVenues(listed)} />
      </section>
      {picks.length > 0 && <section className={styles.venues} aria-label="Venues"><div className={styles.offersHead}><div><p className={styles.eyebrow}>Make room for play</p></div><Link prefetch={false} href="/arenas" className={styles.textLink}>See all {turfs.length} venues</Link></div>
        <div className={styles.venueGrid}>{picks.map(venue => <Link prefetch={false} key={venue.id} href={`/arenas/${venue.id}`} className={styles.venueCard}>
          <span className={styles.venueImage}>{venue.images[0] ? <Image src={venue.images[0]} alt="" fill sizes="(max-width: 900px) 46vw, 25vw" /> : null}</span>
          <span className={styles.venueBody}><strong>{venue.name}</strong><span>{venue.area || venue.city} · {venue.sports.slice(0, 2).join(', ')}</span></span>
        </Link>)}</div></section>}
      <section className={styles.owner} aria-labelledby="owner-title"><Image src="/about/team-training.jpg" alt="" width={2000} height={1333} sizes="(max-width: 760px) 100vw, 68vw" className={styles.ownerPhoto} /><h2 id="owner-title">Own a venue?</h2><p>Get more bookings with OYUN.</p><TransitionLink href="/lets-partner" className={styles.lightButton}>Partner</TransitionLink></section>
    </main>
    <Footer supportEmail={settings.supportEmail} />
  </div>;
}
