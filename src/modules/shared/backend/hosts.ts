// Which part of OYUN each hostname serves (oyun.co.in is the public landing page, each audience has its own subdomain):
//   www.oyun.co.in (and oyun.co.in)  landing entry point and canonical public content
//   app., book., help.               legacy redirects to www
//   partner.oyun.co.in               turf owner dashboard
//   admin.oyun.co.in                 OYUN admin dashboard
// Any other host (localhost, the *.vercel.app address, previews) is left alone, so development and testing behave as before.

export const ROOT_DOMAIN = 'oyun.co.in';
export type HostRole = 'landing' | 'app' | 'book' | 'help' | 'partner' | 'admin' | 'preview';

// The public site opened on this day. Booking is separate: each venue opens through LISTED_TURF_IDS (see listing.ts).
export const LAUNCH_ISO = '2026-12-31T00:00:00+05:30';
export const LAUNCH_AT = new Date(LAUNCH_ISO).getTime();
export const LAUNCH_DATE_LABEL = '31 December 2026';
export const isLaunched = (
  now = Date.now(),
  open = process.env.VERCEL_ENV === 'production' ? undefined : process.env.LAUNCH_OPEN,
) => open === 'true' || now >= LAUNCH_AT;

// Cookie that lets the team see the booking site before launch (set by visiting any page with ?preview=<LAUNCH_PREVIEW_KEY>)
export const PREVIEW_COOKIE = 'oyun_preview';
export function previewAllowed(cookie: string | undefined, key: string | undefined) {
  if (!key || key.length < 16 || !cookie || cookie.length !== key.length) return false;
  let diff = 0;
  for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ cookie.charCodeAt(i);
  return diff === 0;
}

const ROLE_BY_HOST: Record<string, HostRole> = {
  [ROOT_DOMAIN]: 'landing',
  [`www.${ROOT_DOMAIN}`]: 'landing',
  [`app.${ROOT_DOMAIN}`]: 'app',
  [`book.${ROOT_DOMAIN}`]: 'book',
  [`help.${ROOT_DOMAIN}`]: 'help',
  [`partner.${ROOT_DOMAIN}`]: 'partner',
  [`admin.${ROOT_DOMAIN}`]: 'admin',
};

export const hostFor = (role: HostRole) => (role === 'landing' ? `www.${ROOT_DOMAIN}` : `${role}.${ROOT_DOMAIN}`);

export function roleForHost(hostHeader: string | null | undefined): HostRole | null {
  const host = (hostHeader ?? '').toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  // The *.vercel.app address serves the same site, so it follows the same launch gate
  if (/^[a-z0-9-]+\.vercel\.app$/.test(host)) return 'preview';
  return ROLE_BY_HOST[host] ?? null;
}

export type HostRoute = { kind: 'next' } | { kind: 'rewrite'; path: string } | { kind: 'redirect'; host: string; path: string; permanent?: boolean };

// Files and endpoints every host serves (search engines, the install manifest, health checks, share images)
const SHARED = /^\/(api|_next|__clerk)(\/|$)|^\/(robots\.txt|sitemap\.xml|manifest\.webmanifest|opengraph-image|twitter-image|icon|apple-icon)(\/|$)/;

const inArea = (path: string, area: string) => path === area || path.startsWith(`${area}/`);

export interface Access {
  // Past launch, or LAUNCH_OPEN=true: the player site is public
  launched: boolean;
  // A team member with the preview cookie: sees the player site before launch (the landing page still shows at /)
  preview: boolean;
}


const to = (role: HostRole, path: string, permanent = false): HostRoute => ({ kind: 'redirect', host: hostFor(role), path, ...(permanent ? { permanent } : {}) });

// /lets-partner: venue owners can read about joining, and apply, before players can book
const OPEN_BEFORE_LAUNCH = ['/lets-partner', '/blog', '/news', '/about', '/guides', '/faq', '/privacy', '/terms'];

export function routeForHost(role: HostRole | null, pathname: string, access: Access = { launched: false, preview: false }): HostRoute {
  if (!role || SHARED.test(pathname)) return { kind: 'next' };
  const playerSiteOpen = access.launched || access.preview;
  const dashboard = () => inArea(pathname, '/partner') ? to('partner', pathname)
    : inArea(pathname, '/admin') ? to('admin', pathname)
    : null;
  const countdown = () => to('landing', '/countdown');

  switch (role) {
    case 'landing': {
      const dashboardRoute = dashboard();
      if (dashboardRoute) return dashboardRoute;
      if (pathname === '/welcome') return access.launched ? to('landing', '/', true) : countdown();
      if (pathname === '/countdown') return access.launched ? to('landing', '/', true) : { kind: 'next' };
      // The pages linked from the countdown page are open before launch
      if (!playerSiteOpen) return OPEN_BEFORE_LAUNCH.some((area) => inArea(pathname, area)) ? { kind: 'next' } : countdown();
      if (pathname === '/') return { kind: 'rewrite', path: '/landing' };
      return { kind: 'next' };
    }
    case 'app':
    case 'book':
    case 'help':
      if (pathname === '/' && playerSiteOpen) {
        return to('landing', role === 'help' ? '/help' : role === 'book' ? '/arenas' : '/', true);
      }
      return dashboard() ?? (playerSiteOpen ? to('landing', pathname, true) : countdown());
    case 'preview':
      if (inArea(pathname, '/admin') || inArea(pathname, '/partner')) return { kind: 'next' };
      return playerSiteOpen ? { kind: 'next' } : countdown();
    case 'partner':
    case 'admin': {
      const area = `/${role}`;
      if (pathname === '/') return to(role, area);
      if (inArea(pathname, area)) return { kind: 'next' };
      return dashboard() ?? (playerSiteOpen ? to('landing', pathname, true) : countdown());
    }
  }
}
