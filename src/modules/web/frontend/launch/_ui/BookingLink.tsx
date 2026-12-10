'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { BROWSE_URL } from './links';
import { useState, useSyncExternalStore, type ReactNode } from 'react';

const BookingDialog = dynamic(() => import('./BookingDialog'));

const subscribe = () => () => {};
const localHref = () => ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname) ? '/booking' : BROWSE_URL;
const serverHref = () => BROWSE_URL;

export default function BookingLink({ children, className }: { children: ReactNode; className?: string }) {
  const href = useSyncExternalStore(subscribe, localHref, serverHref);
  const [showDialog, setShowDialog] = useState(false);
  return <>
    <Link prefetch={false} href={href} className={className} onClick={event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setShowDialog(true);
    }}>{children}</Link>
    {showDialog && <BookingDialog href={href} onClose={() => setShowDialog(false)} />}
  </>;
}
