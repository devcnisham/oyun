import { demoMode } from '@/modules/shared/backend/demo';
import DemoNotice from '@/modules/shared/frontend/DemoNotice';

// Tells each visitor of a demo deployment that it is not the live site.
// It floats over the page: the site header is fixed to the top, so a banner in the flow would push the page down.
export default function DemoBanner() {
  if (!demoMode()) return null;
  return <DemoNotice title="Demo site">Payments are in test mode and no real money is taken. Bookings here are not real.</DemoNotice>;
}
