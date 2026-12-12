import Link from 'next/link';
import BrandMark from '@/modules/shared/frontend/BrandMark';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { logout } from '@/modules/shared/backend/auth-actions';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import { inr } from '@/modules/shared/frontend/dash/ui';
import { OverviewProvider } from '@/modules/shared/frontend/dash/BannerOverview';
import { getDb } from '@/modules/shared/database/store';
import { rulesFor, turfHours } from '@/modules/shared/lib/pricing';
import { mapTurfToResourcesAndBookables } from '@/modules/shared/lib/venue-mapping';
import { bookingRevenue } from '@/modules/shared/lib/reports';
import { addDays, formatDate, istNow } from '@/modules/shared/lib/time';
import SidebarToggle from '@/modules/shared/frontend/dash/SidebarToggle';
import { ROLE_LABELS, requirePartner } from '@/modules/shared/backend/partner-auth';
import { switchTurf } from '@/modules/partner/backend/partner-actions';
import NavLinks, { type NavItem } from '@/modules/partner/frontend/NavLinks';
import MobileTabBar from '@/modules/partner/frontend/MobileTabBar';
import RollingNumber from '@/modules/shared/frontend/dash/RollingNumber';
import SetupReminder from '@/modules/partner/frontend/SetupReminder';
import BookingAlerts from '@/modules/partner/frontend/BookingAlerts';
import BookingSearch from '@/modules/partner/frontend/BookingSearch';
import UserMenu from '@/modules/partner/frontend/UserMenu';
import MobileDrawerClose, { DrawerButton } from '@/modules/partner/frontend/MobileDrawerClose';
import styles from './layout.module.css';

export default async function PartnerLayout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  const ctx = await requirePartner();

  const db = await getDb();
  const now = istNow();
  const mine = db.bookings.filter((b) => b.turfId === ctx.turf.id);
  const todays = mine.filter((b) => b.date === now.date && !['cancelled', 'refunded'].includes(b.status));
  const taken = new Set([...todays.map((b) => b.hour), ...db.blocks.filter((b) => b.turfId === ctx.turf.id && b.date === now.date).map((b) => b.hour)]);
  const freeHours = turfHours(ctx.turf).filter((h) => h >= now.hour && !taken.has(h)).length;
  const monthRevenue = mine.filter((b) => b.date.startsWith(now.date.slice(0, 7))).reduce((sum, b) => sum + bookingRevenue(b), 0);

  // A few main pages; the rest sit under the one they belong to and show when you are in that section
  const page = (allowed: boolean, href: string, label: string, icon: string): NavItem[] => (allowed ? [{ href, label, icon }] : []);
  const sections = [
    page(true, '/partner', 'Home', 'dashboard'),
    [...page(ctx.can('bookings'), '/partner/bookings', 'Bookings', 'bookings'), ...page(ctx.can('bookings'), '/partner/calendar', 'Calendar', 'calendar'), ...page(ctx.can('checkin'), '/partner/check-in', 'Check-in', 'checkin')],
    [...page(ctx.can('slots'), '/partner/slots', 'Slots', 'slots'), ...page(ctx.can('pricing'), '/partner/pricing', 'Pricing', 'pricing'), ...page(ctx.can('offers'), '/partner/offers', 'Offers', 'offers'), ...page(ctx.can('addons'), '/partner/add-ons', 'Add-ons', 'addons')],
    [...page(ctx.can('payouts'), '/partner/payouts', 'Payouts & GST', 'payouts'), ...page(ctx.can('payouts'), '/partner/analytics', 'Analytics', 'analytics')],
    [...page(ctx.can('turf'), '/partner/turf', 'My venue', 'turf'), ...page(ctx.can('turf'), '/partner/courts', 'Courts & pitches', 'courts'), ...page(ctx.can('staff'), '/partner/staff', 'Staff', 'staff'), ...page(true, '/partner/reviews', 'Reviews', 'reviews')],
    page(true, '/partner/profile', 'Settings', 'settings'),
  ].filter((section) => section.length > 0);
  const nav: NavItem[] = sections.flat();
  // Settings lives in the account menu on desktop; the phone's More sheet still lists it
  const menu: NavItem[] = sections.filter(([main]) => main.href !== '/partner/profile').map(([main, ...children]) => ({ ...main, children }));

  // Phone tab bar: the most used pages this role can open
  const tabs = ['/partner', '/partner/bookings', '/partner/check-in', '/partner/slots', '/partner/reviews']
    .map((href) => nav.find((n) => n.href === href))
    .filter((n): n is NavItem => Boolean(n))
    .slice(0, 4);

  // Each page's title card shows the numbers that matter on that page. Money only for those who may see it.
  const money = ctx.can('payouts');
  const live = mine.filter((b) => !['cancelled', 'refunded'].includes(b.status));
  const nextWeek = live.filter((b) => b.date > now.date && b.date <= addDays(now.date, 7));
  const blocked = db.blocks.filter((b) => b.turfId === ctx.turf.id && b.date >= now.date);
  const offers = db.offers.filter((o) => o.turfId === ctx.turf.id);
  const addOns = db.addOns.filter((a) => a.turfId === ctx.turf.id);
  const rules = rulesFor(db, ctx.turf.id);
  const team = db.staff.filter((m) => m.partnerId === ctx.partner.id);
  const { resources, bookables } = mapTurfToResourcesAndBookables(ctx.turf);
  const checkedIn = todays.filter((b) => b.status === 'checked_in').length;
  const monthPaid = mine.filter((b) => b.date.startsWith(now.date.slice(0, 7)) && bookingRevenue(b) > 0).length;
  const since = addDays(now.date, -2);
  const recentOnline = ctx.can('bookings')
    ? mine.filter((b) => b.source === 'online' && b.status === 'confirmed' && b.createdAt.slice(0, 10) >= since).map((b) => ({ id: b.id, name: b.customerName, when: `${formatDate(b.date, { day: 'numeric', month: 'short' })} · ${b.timeLabel}` }))
    : [];
  // A new venue sees what is left to set up; the reminder goes away when it is all done or closed
  const setup = [
    { label: 'Add photos of your venue', done: ctx.turf.images.length > 0, href: ctx.can('turf') ? '/partner/turf' : undefined },
    { label: 'Set your prices', done: Boolean(db.pricing[ctx.turf.id]), href: ctx.can('pricing') ? '/partner/pricing' : undefined },
    { label: 'Add your front desk or manager', done: team.length > 0, href: ctx.can('staff') ? '/partner/staff' : undefined },
    { label: 'Take your first booking', done: mine.length > 0, href: undefined },
  ];
  const nextStep = setup.find((step) => !step.done);
  type Figure = [value: string | number, label: string];
  const figures: Record<string, Figure[]> = {
    '/partner': [[todays.length, 'bookings today'], [freeHours, 'hours free'], ...(money ? [[inr(monthRevenue), 'this month'] as Figure] : [])],
    '/partner/bookings': [[todays.length, 'today'], [nextWeek.length, 'next 7 days'], [mine.filter((b) => b.status === 'cancelled' && b.date.startsWith(now.date.slice(0, 7))).length, 'cancelled this month']],
    '/partner/calendar': [[todays.length, 'booked today'], [nextWeek.length, 'next 7 days'], [blocked.filter((b) => b.date <= addDays(now.date, 7)).length, 'hours blocked']],
    '/partner/check-in': [[todays.length - checkedIn, 'still to arrive'], [checkedIn, 'checked in']],
    '/partner/slots': [[freeHours, 'free today'], [todays.length, 'booked today'], [blocked.filter((b) => b.date === now.date).length, 'blocked today']],
    '/partner/pricing': [[inr(ctx.turf.pricePerHour), 'base price an hour'], [`+${rules.peakEnabled ? rules.peakPercent : 0}%`, 'peak hours'], [`+${rules.weekendEnabled ? rules.weekendPercent : 0}%`, 'weekends']],
    '/partner/offers': [[offers.filter((o) => o.active).length, 'offers running'], [offers.filter((o) => !o.active).length, 'paused']],
    '/partner/add-ons': [[addOns.filter((a) => a.active).length, 'items on sale'], [addOns.filter((a) => !a.active).length, 'hidden']],
    '/partner/payouts': money ? [[inr(monthRevenue), 'this month'], [monthPaid, 'paid bookings']] : [],
    '/partner/analytics': money ? [[monthPaid, 'paid this month'], [monthPaid ? inr(Math.round(monthRevenue / monthPaid)) : inr(0), 'per booking']] : [],
    '/partner/turf': [[ctx.turf.openTime, 'opens'], [ctx.turf.closeTime, 'closes'], [ctx.turf.sports.length, ctx.turf.sports.length === 1 ? 'sport' : 'sports']],
    '/partner/courts': [[resources.length, resources.length === 1 ? 'court' : 'courts'], [bookables.length, 'ways to book']],
    '/partner/staff': [[team.length + 1, team.length ? 'people with logins' : 'login, just the owner']],
    '/partner/reviews': [[ctx.turf.reviewCount ? ctx.turf.rating.toFixed(1) : '—', 'average rating'], [ctx.turf.reviewCount, 'ratings']],
  };
  const overview = Object.fromEntries(
    Object.entries(figures).filter(([, list]) => list.length).map(([path, list]) => [path, (
      <ul key={path} className={styles.overview} aria-label="At a glance">
        {list.map(([value, label]) => <li key={label}><RollingNumber value={String(value)} /> <span>{label}</span></li>)}
      </ul>
    )]),
  );

  return (
    <div className={styles.layout} data-partner>
      <MobileDrawerClose />
      <input type="checkbox" id="mobile-menu" className={styles.mobileMenuToggle} aria-hidden="true" tabIndex={-1} />
      <label htmlFor="mobile-menu" className={styles.mobileMenuOverlay} aria-label="Close menu"></label>
      
      <header className={`${styles.mobileHeader} noPrint`}>
        <Link href="/" className={styles.logo}>
          <BrandMark size={32} shadow={false} />
          <div className={styles.logoText}>
            <span className={styles.logoName}>OYUN</span>
            <span className={styles.logoTag}>Partner</span>
          </div>
        </Link>
        <DrawerButton open label="Open menu" className={styles.menuBtn}><NavIcon name="menu" size={20} /></DrawerButton>
      </header>

      <aside className={`${styles.sidebar} noPrint`}>
        <div className={styles.brand}>
          <Link href="/" className={styles.logo}>
            <BrandMark size={32} shadow={false} />
            <div className={styles.logoText}>
              <span className={styles.logoName}>OYUN</span>
              <span className={styles.logoTag}>Partner</span>
            </div>
          </Link>
          <DrawerButton open={false} label="Close menu" className={styles.closeBtn}><NavIcon name="close" size={18} /></DrawerButton>
        </div>

        <nav className={styles.nav}>
          <div className={styles.navGroup}>
            <NavLinks items={menu} linkClass={styles.navLink} activeClass={styles.active} iconClass={styles.navIcon} subClass={styles.subNav} />
          </div>
          <SidebarToggle variant="button" className={styles.hideMenu} />
        </nav>

        <div className={styles.sidebarBottom}>
          <UserMenu name={ctx.userName} detail={`${ROLE_LABELS[ctx.role]} · ${ctx.turf.name}`} email={(ctx.staff ?? ctx.partner).email} logout={logout.bind(null, 'partner')} />
        </div>
      </aside>

      <main className={styles.main}>
        <header className={`${styles.header} noPrint`}>
          <div className={styles.headerTitle}>
            {/* With several venues the switcher beside this already names the one you are on */}
            {ctx.turfs.length === 1 && <p className={styles.greeting}>{ctx.turf.name}</p>}
            <span className={styles.openState} data-open={turfHours(ctx.turf).includes(now.hour)}>
              {turfHours(ctx.turf).includes(now.hour) ? 'Open' : 'Closed'}
            </span>
            {ctx.turfs.length > 1 && (
              <div className={styles.turfName}>
                <ActionForm action={switchTurf} inline>
                  <select name="turfId" defaultValue={ctx.turf.id} aria-label="Switch venue" style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontWeight: 600 }}>
                    {ctx.turfs.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                  <button type="submit" className="btn btn--secondary btn--sm">Switch</button>
                </ActionForm>
              </div>
            )}
          </div>
          <div className={styles.headerActions}>
            {ctx.can('bookings') && (
              <BookingSearch className={styles.headerSearch} />
            )}
            <form action={logout.bind(null, 'partner')} className={styles.phoneLogout}>
              <button type="submit" className="btn btn--secondary btn--sm">Log Out</button>
            </form>
          </div>
        </header>
        <div className={styles.content}><OverviewProvider value={overview}>{children}</OverviewProvider></div>
      </main>
      {modal}
      {nextStep && <SetupReminder storageKey={`oyun-setup-closed-${ctx.turf.id}`} done={setup.filter((step) => step.done).length} total={setup.length} next={nextStep} />}
      {ctx.can('bookings') && <BookingAlerts bookings={recentOnline} />}

      <MobileTabBar items={tabs} sections={menu} logout={logout.bind(null, 'partner')} />
    </div>
  );
}
