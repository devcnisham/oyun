'use client';

import { createContext, useContext } from 'react';
import { usePathname } from 'next/navigation';
import RollingNumber from './RollingNumber';

// A dashboard hands down a summary for each of its pages, keyed by address, and the page's title card
// shows the one that belongs to it. Where none is given, nothing shows.
const Overview = createContext<Record<string, React.ReactNode> | null>(null);

export function OverviewProvider({ value, children }: { value: Record<string, React.ReactNode>; children: React.ReactNode }) {
  return <Overview.Provider value={value}>{children}</Overview.Provider>;
}

export default function BannerOverview() {
  const pathname = usePathname();
  return useContext(Overview)?.[pathname] ?? null;
}

// Number cards spin only on a dashboard that has an overview; elsewhere they print as they are
export function StatValue({ value }: { value: React.ReactNode }) {
  const spins = useContext(Overview) !== null && (typeof value === 'string' || typeof value === 'number');
  return spins ? <RollingNumber value={String(value)} /> : value;
}
