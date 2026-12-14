'use client';

import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import { BROWSE_URL } from '@/modules/web/frontend/launch/_ui/links';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const EASE = 'cubic-bezier(.76, 0, .24, 1)';
const GIVE_UP_MS = 6000;

let running = false;

/** A wine circle grows from the tap, the next page loads behind it, then the cover lifts away. */
async function transition(x: number, y: number, path: string, go: () => void) {
  running = true;
  const cover = document.createElement('div');
  cover.setAttribute('aria-hidden', 'true');
  cover.style.cssText = 'position:fixed;inset:0;z-index:3000;display:grid;place-items:center;background:#4a0000;pointer-events:none';
  const word = document.createElement('span');
  word.textContent = 'OYUN';
  word.style.cssText = 'font:italic 700 64px/1 var(--font-wordmark-family,sans-serif);color:#fff';
  cover.append(word);
  // On <body>, so it survives the page change underneath
  document.body.append(cover);

  try {
    word.animate([{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: 200, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' });
    await cover.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(150vmax at ${x}px ${y}px)` }], { duration: 600, easing: EASE, fill: 'forwards' }).finished;
    go();
    const started = Date.now();
    while (window.location.pathname !== path && Date.now() - started < GIVE_UP_MS) await new Promise(r => setTimeout(r, 50));
    await new Promise(r => setTimeout(r, 300));
    await cover.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 600, easing: EASE, fill: 'forwards' }).finished;
  } finally {
    cover.remove();
    running = false;
  }
}

export default function TransitionLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const router = useRouter();

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    // New-tab clicks and reduced motion get a plain link
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    if (running) return;
    // Keyboard activation has no pointer position, so grow from the button's middle
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || box.left + box.width / 2;
    const y = e.clientY || box.top + box.height / 2;
    void transition(x, y, href, () => router.push(href));
  };

  return <Link prefetch={false} href={href} className={className} onClick={onClick}>{children}</Link>;
}

// Keep the landing page prerendered. A production build can also run on localhost.
const subscribe = () => () => {};
const isLoopback = () => ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const serverLocal = () => process.env.NODE_ENV === 'development';

export function BrowseLink({ demo, className }: { demo: boolean; className: string }) {
  const local = useSyncExternalStore(subscribe, isLoopback, serverLocal);
  return <TransitionLink href={demo || local ? '/booking' : BROWSE_URL} className={className}>Browse</TransitionLink>;
}
