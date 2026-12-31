'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Image from 'next/image';
import Link from 'next/link';
import { SPORTS } from '@/modules/web/lib/sports';
import styles from './PartnerBenefits.module.css';

// Screenshots of the partner dashboard itself, and only things it does today. Retake them when those screens change, into a new folder: images are cached by address.
const SCREENS = [
  { tab: 'Today', title: 'See your whole day', text: 'What is booked, what is free and what has come in. Add a walk-in with a name and number, and that hour closes online.', src: '/partner-screens/2026-12/today.jpg', alt: 'Partner dashboard home screen: 10 bookings today, each hour with its courts, and the next player to arrive' },
  { tab: 'Slots', title: 'Shut any hour', text: 'Repairs, a private event, or a regular who phoned ahead. Block one court or the whole venue, and nobody can book it online.', src: '/partner-screens/2026-12/slots.jpg', alt: 'Manage slots screen with day, week and month views and a button for each court' },
  { tab: 'Pricing', title: 'Set your own rates', text: 'Charge more on busy nights. When afternoons sit empty, put up a cheaper deal.', src: '/partner-screens/2026-12/pricing.jpg', alt: 'Pricing screen with a base price per hour and peak hours from 5 PM to 10 PM' },
  { tab: 'Check-in', title: 'Scan them in', text: 'Every booking has a QR code. Your front desk scans it, or types the code, and sees what is left to pay.', src: '/partner-screens/2026-12/check-in.jpg', alt: 'Check-in desk screen with a booking code field and a Scan QR button' },
];

const DAY = [
  ['7 AM', 'The early game books itself', 'A player picked the slot last night. It is already on your calendar.'],
  ['1 PM', 'Fill the quiet hours', 'Afternoons empty? Put up a daytime deal that players see on OYUN.'],
  ['6 PM', 'Someone walks in', 'Add the walk-in at the counter. Nobody online can take the same hour.'],
  ['11 PM', 'Close up and check', 'What came in today and what is booked tomorrow, before you lock the gate.'],
];

const STEPS = [
  ['Apply', 'Your details, your venue, your rates. A few minutes.'],
  ['We check it', 'Our team contacts you within 24 to 48 hours. Once approved, we give you your login.'],
  ['Take bookings', 'Set your password, check your prices and add photos. Players can book once we open your venue.'],
];

const QUESTIONS = [
  ['What does it cost?', 'Joining is free, and players pay you at the venue. If a commission applies, it is agreed with you separately and shown in your dashboard.'],
  ['How do players pay?', 'They pay you at the venue, by cash or UPI. Nothing is charged online.'],
  ['What kind of venue can apply?', 'Football turfs, box cricket, badminton, pickleball and padel courts in Mangalore.'],
  ['I have more than one court. Does that work?', 'Yes. At your desk you can price, book and block each court on its own. Online, players still book the whole venue for the hour.'],
  ['How will I know about a new booking?', 'It appears in your dashboard. Keep it open at the desk and a new booking pops up within about 30 seconds, with a sound if you turn it on. We do not send SMS or WhatsApp alerts yet.'],
  ['What if a player cancels or does not turn up?', 'Players can cancel up to 2 hours before the slot, and the hour opens again. If someone does not turn up, your desk marks a no-show. Players pay at the venue, so there is no advance to keep.'],
  ['What about rain?', 'If your venue is outdoors, mark the day as rained out. Players with a booking that day can then cancel until the slot starts.'],
  ['We close after midnight. Can we join?', 'Yes. For now, slots run until midnight. Later hours are not supported yet.'],
  ['Can my staff use it?', 'Yes. Your manager and front desk get their own logins and see only what their job needs.'],
  ['Do I need a computer?', 'No. The dashboard works in your phone browser, and on a computer too.'],
];

export default function PartnerBenefits({ onApply }: { onApply: () => void }) {
  const [active, setActive] = useState(0);
  const [stuck, setStuck] = useState(false);
  // The tour plays by itself while on screen, until someone picks a tab
  const [touring, setTouring] = useState(false);
  const [picked, setPicked] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (picked || !stage.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(([entry]) => setTouring(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, [picked]);
  const playing = touring && !picked;
  const [desktop, setDesktop] = useState(false);
  // Where the browser can, the phone grows into the laptop instead of jumping
  const swapDevice = () => {
    const flip = () => flushSync(() => setDesktop((d) => !d));
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return flip();
    document.startViewTransition(flip);
  };
  const closing = useRef<HTMLElement>(null);

  // Phones: offer Apply once the first screen is gone, until the closing Apply button arrives
  useEffect(() => {
    const update = () => setStuck(window.scrollY > window.innerHeight * 0.8 && (closing.current?.getBoundingClientRect().top ?? Infinity) > window.innerHeight);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return (
    <div className={styles.wrap}>
      <section id="benefits" className={styles.section} aria-labelledby="benefits-title">
        <h2 id="benefits-title" className={styles.lines}><span>Run your ground</span> <span>from your phone.</span></h2>
        <div ref={stage} className={styles.stage} data-playing={playing} data-view={desktop ? 'desktop' : 'phone'}>
          <div className={styles.tabs} role="group" aria-label="What the dashboard does">
            {SCREENS.map((s, i) => (
              <button key={s.tab} type="button" aria-pressed={active === i} onClick={() => { setPicked(true); setActive(i); }}>
                <span>{s.tab}</span>
                <strong>{s.title}</strong>
                <em>{s.text}</em>
                {active === i && playing && <u aria-hidden="true" onAnimationEnd={() => setActive((i + 1) % SCREENS.length)} />}
              </button>
            ))}
          </div>
          {/* Phones show the chosen feature's words under the chips */}
          <div className={styles.caption} aria-live={playing ? 'off' : 'polite'}>
            <div key={active} className={styles.captionIn}>
              <strong>{SCREENS[active].title}</strong>
              <p>{SCREENS[active].text}</p>
            </div>
          </div>
          <div className={styles.device}>
            <div className={styles.morph}>
            {/* An iPhone 17 Pro Max as the iOS Simulator shows it: 440 × 956 points, screenshots taken at that width */}
            <div className={styles.phone}>
              <span className={styles.buttons} aria-hidden="true"><i /><i /><i /><i /><i /></span>
              <div className={styles.screen}>
                <div className={styles.status} aria-hidden="true">
                  <span>9:41</span>
                  <i />
                  <svg viewBox="0 0 78 14" fill="currentColor">
                    <path d="M1 10h3v3H1zM6 7.5h3V13H6zM11 5h3v8h-3zM16 2h3v11h-3z" />
                    <path d="M34 3.2c3 0 5.7 1.1 7.7 3l-1.6 1.6a8.7 8.7 0 0 0-12.2 0l-1.6-1.6c2-1.9 4.7-3 7.7-3Zm0 4.1c1.8 0 3.5.7 4.7 1.9L34 13.8l-4.7-4.6A6.6 6.6 0 0 1 34 7.3Z" />
                    <rect x="49.5" y="1.5" width="24" height="11.5" rx="3.5" fill="none" stroke="currentColor" opacity=".4" />
                    <rect x="51.5" y="3.5" width="20" height="7.5" rx="2" />
                    <path d="M75 5.2c1.3.3 1.3 3.8 0 4.1Z" opacity=".45" />
                  </svg>
                </div>
                <div className={styles.shots}>
                  {SCREENS.map((s, i) => (
                    <Image key={s.src} src={s.src} alt={active === i ? s.alt : ''} aria-hidden={active !== i} data-on={active === i} width={660} height={1341} sizes="(max-width: 760px) 70vw, 300px" />
                  ))}
                </div>
                <span className={styles.home} aria-hidden="true" />
              </div>
            </div>
            <div className={styles.laptop}>
              <div className={styles.lid}>
                {SCREENS.map((s, i) => (
                  <Image key={s.src} src={s.src.replace('.jpg', '-desktop.jpg')} alt={active === i ? `${s.alt}, on a computer` : ''} aria-hidden={active !== i} data-on={active === i} loading={active === i ? 'eager' : 'lazy'} width={1920} height={1200} sizes="(max-width: 760px) 90vw, 860px" />
                ))}
              </div>
              <span className={styles.base} aria-hidden="true" />
            </div>
            </div>
            {/* Its hit area covers the whole device, so clicking the screen switches too */}
            <button type="button" className={styles.swap} onClick={swapDevice}>{desktop ? 'See it on a phone' : 'See it on a laptop'}</button>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="more-title">
        <h2 id="more-title">And the rest<br />of the kit.</h2>
        <ul className={styles.bento}>
          <li className={`${styles.card} ${styles.wide} ${styles.wine}`}>
            <h3>QR check-in</h3>
            <p>Scan the code at the gate, see what is due, take the money and check them in.</p>
            <div className={styles.qr} aria-hidden="true">{Array.from({ length: 49 }, (_, i) => <i key={i} data-on={[0,1,2,4,5,6,7,9,11,13,14,15,16,18,20,23,24,26,28,30,32,34,35,36,37,40,42,43,44,46,48].includes(i)} />)}</div>
          </li>
          <li className={`${styles.card} ${styles.light}`}>
            <h3>Offers</h3>
            <p>Run a deal on the hours you struggle to sell.</p>
            <div className={styles.ticket} aria-hidden="true"><span>Daytime deal</span><b>Every day, 1 PM to 4 PM</b></div>
          </li>
          <li className={styles.card}>
            <h3>Court by court</h3>
            <p>Give each court its own name and price. Your desk books and blocks them one by one.</p>
            <div className={styles.pills} aria-hidden="true"><span>Main turf</span><span>Court 1</span><span>Court 2</span></div>
          </li>
          <li className={styles.card}>
            <h3>Staff logins</h3>
            <p>Everyone gets their own, with only the access their job needs.</p>
            <div className={styles.pills} aria-hidden="true"><span>Owner</span><span>Manager</span><span>Front desk</span></div>
          </li>
          <li className={styles.card}>
            <h3>Add-ons</h3>
            <p>Sell the extras along with the slot.</p>
            <div className={styles.pills} aria-hidden="true"><span>Bibs</span><span>Balls</span><span>Rackets</span></div>
          </li>
          <li className={`${styles.card} ${styles.light}`}>
            <h3>Reviews</h3>
            <p>See what players say after they have played.</p>
            <div className={styles.stars} aria-hidden="true">☆☆☆☆☆</div>
          </li>
          <li className={`${styles.card} ${styles.wide}`}>
            <h3>Invoices and GST</h3>
            <p>Players pay you directly. Every paid booking gets a receipt, or a GST invoice once you add your GSTIN. Download the last 90 days for your accountant.</p>
            <div className={styles.receipt} aria-hidden="true"><span>Booking <b>Receipt</b></span><span>With your GSTIN <b>GST invoice</b></span><span>For your accountant <b>CSV download</b></span></div>
          </li>
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="day-title">
        <h2 id="day-title">One day,<br />start to close.</h2>
        <ol className={styles.day}>
          {DAY.map(([time, title, text]) => <li key={time}><span>{time}</span><h3>{title}</h3><p>{text}</p></li>)}
        </ol>
      </section>

      <section className={styles.section} aria-labelledby="sports-title">
        <h2 id="sports-title">What you<br />can list.</h2>
        {/* Scrolls sideways on phones, so the keyboard must be able to reach it */}
        <ul className={styles.sports} tabIndex={0} aria-label="Sports you can list">
          {SPORTS.map((sport) => (
            <li key={sport.value}>
              <Image src={sport.image} alt="" fill sizes="(max-width: 760px) 60vw, 220px" />
              <h3>{sport.label}</h3>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="steps-title">
        <h2 id="steps-title">Free to join.<br />Live in three moves.</h2>
        <ol className={styles.steps}>
          {STEPS.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
        </ol>
      </section>

      <section className={`${styles.section} ${styles.faqRow}`} aria-labelledby="questions-title">
        <h2 id="questions-title">Fair questions.</h2>
        <div className={styles.faq}>
          {QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      <div className={styles.sticky} data-on={stuck} inert={!stuck}>
        <button type="button" onClick={onApply} aria-haspopup="dialog">Join as a partner</button>
      </div>

      <section ref={closing} className={styles.cta} aria-labelledby="cta-title">
        <h2 id="cta-title">Your empty slots<br />are waiting.</h2>
        <button type="button" onClick={onApply} aria-haspopup="dialog">Apply now</button>
        <p>Something else on your mind? <Link href="/help">Contact us</Link></p>
      </section>
    </div>
  );
}
