'use client';

import { bookingCodeFromQr } from '@/modules/shared/lib/booking-qr';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import { useActionState, useEffect, useRef, useState } from 'react';
import { dash } from '@/modules/shared/frontend/dash/ui';
import { checkInBooking } from '@/modules/partner/backend/partner-actions';
import type { ActionResult } from '@/modules/shared/database/types';

// Chrome on Android reads QR codes itself. iPhones and other browsers do not, so they load a small reader when the camera opens.
interface DetectedBarcode { rawValue: string }
interface BarcodeDetectorLike { detect(source: HTMLVideoElement): Promise<DetectedBarcode[]> }
declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
  }
}

async function qrReader(): Promise<(video: HTMLVideoElement) => Promise<string | undefined>> {
  if (window.BarcodeDetector) {
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    return async (video) => (await detector.detect(video))[0]?.rawValue;
  }
  const { default: jsQR } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return async (video) => {
    if (!ctx || !video.videoWidth) return undefined;
    // A smaller frame is enough for a QR code and keeps older phones smooth
    const scale = Math.min(1, 640 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(data, width, height)?.data;
  };
}

export default function CheckInDesk({ initialCode = '' }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode);
  const [state, formAction, pending] = useActionState(async (prev: ActionResult, fd: FormData) => {
    const res = await checkInBooking(prev, fd);
    if (res?.ok) setCode(''); // ready for the next player
    return res;
  }, null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  };

  useEffect(() => stopCamera, []);

  useEffect(() => {
    if (!scanning) return;
    let raf = 0;
    let stopped = false;
    let read: Awaited<ReturnType<typeof qrReader>>;

    const tick = async () => {
      if (stopped || !videoRef.current) return;
      try {
        const value = (await read(videoRef.current))?.trim();
        if (stopped) return;
        if (value) {
          const bookingCode = bookingCodeFromQr(value);
          if (!bookingCode) { setScanError('This is not an OYUN booking QR code.'); stopCamera(); return; }
          setCode(bookingCode);
          stopCamera();
          // Let React apply the value before submitting
          requestAnimationFrame(() => formRef.current?.requestSubmit());
          return;
        }
      } catch {
        // frame not ready yet
      }
      raf = requestAnimationFrame(tick);
    };
    qrReader().then((reader) => {
      read = reader;
      if (!stopped) raf = requestAnimationFrame(tick);
    }, () => {
      setScanError('The QR reader could not load. Type the code instead.');
      stopCamera();
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
  }, [scanning]);

  const startCamera = async () => {
    setScanError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScanning(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setScanError('Could not open the camera. Allow camera access or type the code.');
    }
  };

  return (
    <div className={dash.form}>
      <form ref={formRef} action={formAction} className={dash.inline} style={{ width: '100%' }}>
        <input
          name="code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          aria-label="Booking code"
          placeholder="Booking code"
          className={dash.input}
          style={{ flex: 1, minWidth: 200, fontSize: 18, fontFamily: 'ui-monospace, monospace', letterSpacing: '0.05em' }}
          autoFocus
          required
        />
        <button type="submit" className={dash.btn} disabled={pending}>{pending ? 'Checking…' : 'Check in'}</button>
        {scanning ? (
          <button type="button" className={`${dash.btn} ${dash.btnSecondary}`} onClick={stopCamera}>Stop camera</button>
        ) : (
          <button type="button" className={`${dash.btn} ${dash.btnSecondary}`} onClick={startCamera}><NavIcon name="camera" size={16} /> Scan QR</button>
        )}
      </form>

      {scanning && (
        <video ref={videoRef} muted playsInline style={{ width: '100%', maxWidth: 420, borderRadius: 12, background: '#000' }} />
      )}
      {scanError && <p className={`${dash.message} ${dash.error}`}>{scanError}</p>}
      {state?.data?.due && (
        // The player owes a balance: the desk confirms it took the cash before the check-in goes through
        <form action={formAction} className={dash.inline}>
          <input type="hidden" name="code" value={state.data.code} />
          <input type="hidden" name="cashCollected" value="true" />
          <button type="submit" className={dash.btn} disabled={pending}>Cash collected: ₹{state.data.due} — check in</button>
        </form>
      )}
      {state?.error && <p role="alert" className={`${dash.message} ${dash.error}`}>{state.error}</p>}
      {state?.ok && <p role="status" className={`${dash.message} ${dash.success}`} style={{ fontSize: 16, fontWeight: 600 }}>{state.ok}</p>}
    </div>
  );
}
