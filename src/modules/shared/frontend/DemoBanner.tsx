import { demoMode } from '@/modules/shared/backend/demo';

// Shown on every page of a demo deployment so nobody mistakes it for the live site.
export default function DemoBanner() {
  if (!demoMode()) return null;
  return (
    <p role="note" style={{ margin: 0, padding: '8px 16px', textAlign: 'center', background: '#fff3cd', color: '#4a3b00', fontSize: 13, fontWeight: 600 }}>
      Demo site. Payments are in test mode and no real money is taken. Bookings here are not real.
    </p>
  );
}
