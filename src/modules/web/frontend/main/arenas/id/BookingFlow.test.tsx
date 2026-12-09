import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { seed } from '@/modules/shared/database/seed';
import type { Slot } from '@/modules/shared/database/types';
import BookingFlow, { type BookingFlowProps } from './BookingFlow';

// Router, auth and server actions need a running Next.js app; the first render never calls the actions
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/modules/web/frontend/hooks/use-account', () => ({
  useAccount: () => ({ signedIn: false }),
  useOpenClerkSignIn: () => vi.fn(),
}));
vi.mock('@/modules/web/backend/booking-actions', () => ({
  createBookings: vi.fn(),
  getSlotsForDate: vi.fn(),
  holdSlots: vi.fn(),
  releaseHolds: vi.fn(),
}));

const turf = { ...seed().turfs[0], name: 'Test Arena', halfPitch: false };
const slot = (hour: number, available: boolean): Slot => ({
  date: '2030-01-02', hour, label: `${hour}:00`, price: 800, basePrice: 800, tags: [], available, reason: available ? null : 'past',
});

const props: BookingFlowProps = {
  turf,
  dates: [
    { date: '2030-01-01', label: 'Tue, 1 Jan', day: 'Tue', num: '1' },
    { date: '2030-01-02', label: 'Wed, 2 Jan', day: 'Wed', num: '2' },
  ],
  initialDate: '2030-01-02',
  initialSlots: [slot(7, true), slot(8, true), slot(9, false)],
  rewards: { cashbackEnabled: false, cashbackPercent: 0, cashbackMax: 0, referralEnabled: false, refereeReward: 0 },
  initialReferral: '',
};

const render = (overrides: Partial<BookingFlowProps> = {}) => renderToStaticMarkup(<BookingFlow {...props} {...overrides} />);

test('marks only the initial date as selected', () => {
  const tabs = render().match(/<button[^>]*role="tab"[^>]*>/g) ?? [];
  expect(tabs).toHaveLength(2);
  expect(tabs[0]).toContain('aria-selected="false"');
  expect(tabs[1]).toContain('aria-selected="true"');
});

test('counts only the available slots as open', () => {
  expect(render()).toContain('2 open');
  expect(render({ initialSlots: [slot(9, false)] })).toContain('0 open');
});

test('summarises an empty reservation for the chosen venue and date', () => {
  const html = render();
  expect(html).toContain('Test Arena');
  expect(html).toContain('Wed, 2 Jan');
  expect(html).toContain('Pick your slots');
  expect(html).toContain('₹0');
  expect(html).toContain('Nothing is charged online. Pay at the venue.');
});

test('keeps both checkout buttons disabled until a slot is picked', () => {
  const buttons = render().match(/<button[^>]*>Proceed(?: to checkout)?<\/button>/g) ?? [];
  expect(buttons).toHaveLength(2);
  for (const button of buttons) expect(button).toContain('disabled=""');
});

test('does not open checkout, payment or a toast on first render', () => {
  const html = render();
  expect(html).not.toContain('role="dialog"');
  expect(html).not.toContain('role="status"');
  expect(html).not.toContain('data-booking-selection');
});
