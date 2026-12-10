import type { Metadata } from 'next';
import { ogBase } from '@/modules/web/lib/seo';

export const metadata: Metadata = {
  title: 'Partner With OYUN | List a Venue in Mangalore',
  description:
    'Bring your sports venue to OYUN. Apply to list your venue in Mangalore and manage availability, bookings and player check-ins from your partner dashboard.',
  alternates: { canonical: '/lets-partner' },
  openGraph: { ...ogBase('/lets-partner'), title: 'Partner With OYUN' },
};

export default function ListTurfLayout({ children }: { children: React.ReactNode }) {
  return children;
}
