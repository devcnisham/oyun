'use client';

import { useEffect, useRef } from 'react';
import Script from 'next/script';
import { ADSENSE_CLIENT } from '@/modules/shared/backend/ads';

/** One AdSense unit. Rendered only when ads are on and the visitor picked "Accept all". */
export default function AdUnit({ slot }: { slot: string }) {
  const requested = useRef(false);
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    const w = window as unknown as { adsbygoogle?: object[] };
    (w.adsbygoogle = w.adsbygoogle || []).push({});
  }, []);
  return (
    <>
      <Script id="adsense" src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`} crossOrigin="anonymous" strategy="lazyOnload" />
      <ins className="adsbygoogle" style={{ display: 'block' }} data-ad-client={ADSENSE_CLIENT} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
    </>
  );
}
