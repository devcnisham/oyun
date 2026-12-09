import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { demoMode } from '@/modules/shared/backend/demo';
import { roleForHost } from '@/modules/shared/backend/hosts';
import { SITE_URL } from '@/modules/web/lib/site';

// Read the site URL and the requesting host at request time, not build time
export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  // The demo site is for showing, not for searching
  if (demoMode()) return { rules: [{ userAgent: '*', disallow: '/' }] };
  const h = await headers();
  const role = roleForHost(h.get('x-forwarded-host') ?? h.get('host'));
  // Only www is indexed. The booking experience and dashboard hosts are excluded to avoid duplicate public content.
  if (role && role !== 'landing') return { rules: [{ userAgent: '*', disallow: '/' }] };
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Private dashboards, personal pages, sign-in and server endpoints
        disallow: ['/admin', '/partner', '/bookings', '/profile', '/settings', '/saved', '/api/', '/*?*ref='],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
