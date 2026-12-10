import { demoMode } from '@/modules/shared/backend/demo';
import DemoNotice from '@/modules/shared/frontend/DemoNotice';

// Shown once to each visitor of a demo deployment so nobody mistakes it for the live site.
// It floats above the bottom edge instead of sitting in the page flow: the site header is fixed to the top, so a banner
// in the flow would push the page down 36px and leave an empty gap under the header.
export default function DemoBanner() {
  if (!demoMode()) return null;
  return (
    <DemoNotice
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 'calc(var(--bottom-nav-h, 0px) + 12px)',
        transform: 'translateX(-50%)',
        zIndex: 1000,
        margin: 0,
        padding: '7px 14px',
        maxWidth: 'calc(100vw - 24px)',
        textAlign: 'center',
        background: '#fff3cd',
        color: '#4a3b00',
        border: '1px solid #ecd48a',
        borderRadius: 999,
        boxShadow: '0 6px 20px #2b1e1a26',
        fontSize: 12.5,
        fontWeight: 600,
        lineHeight: 1.35,
        pointerEvents: 'none',
      }}
    >
      Demo site. Payments are in test mode and no real money is taken. Bookings here are not real.
    </DemoNotice>
  );
}
