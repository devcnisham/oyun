// "List your turf" form rules, shared by the browser (instant feedback) and the server (the real check)
import { markupOn } from '@/modules/shared/lib/pricing';
import { hoursError } from '@/modules/shared/lib/hours';
import { venueOptionsFor } from '@/modules/web/lib/venue-application-options';

export interface ApplicationFields {
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  whatsapp: string;
  turfName: string;
  area: string;
  address: string;
  sport?: string;
  size: string;
  surface: string;
  openTime: string;
  closeTime: string;
  weekdayPrice: string;
  eveningPrice: string;
  weekendPrice: string;
  description: string;
}

export type FieldErrors = Partial<Record<keyof ApplicationFields, string>>;

export const STEP_FIELDS: Record<number, (keyof ApplicationFields)[]> = {
  1: ['ownerName', 'ownerPhone', 'ownerEmail', 'whatsapp'],
  2: ['turfName', 'area', 'sport', 'size', 'address', 'surface', 'openTime', 'closeTime'],
  3: ['weekdayPrice', 'eveningPrice', 'weekendPrice'],
  4: ['description'],
};

const digits = (v: string) => {
  const d = v.replace(/\D/g, '');
  return d.length > 10 ? d.slice(-10) : d;
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function price(v: string, label: string): string | undefined {
  if (!v.trim()) return `Enter the ${label}`;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 100 || n > 20000) return `${label[0].toUpperCase()}${label.slice(1)} must be between ₹100 and ₹20,000`;
}

// Evening and weekend rates are kept as an increase of 0 to 200% on the weekday rate, so anything else could not be honoured
function versusWeekday(v: string, weekday: string, label: string): string | undefined {
  const base = Number(weekday);
  if (!base) return;
  if (Number(v) < base) return `The ${label} rate cannot be lower than the weekday rate. You can add a cheaper deal later under Offers`;
  if (Number(v) > base * 3) return `The ${label} rate can be up to three times the weekday rate`;
}

/** What players pay on a Saturday or Sunday evening, when both increases apply. Null until all three rates are in. */
export function weekendEveningRate(f: Pick<ApplicationFields, 'weekdayPrice' | 'eveningPrice' | 'weekendPrice'>): number | null {
  const [weekday, evening, weekend] = [f.weekdayPrice, f.eveningPrice, f.weekendPrice].map(Number);
  if (!(weekday >= 100 && evening >= weekday && weekend >= weekday)) return null;
  const add = (quoted: number) => Math.round((weekday * markupOn(weekday, quoted)) / 100);
  return weekday + add(evening) + add(weekend);
}

export function validateApplication(f: ApplicationFields, steps: number[] = [1, 2, 3, 4]): FieldErrors {
  const e: FieldErrors = {};
  const want = new Set(steps.flatMap((s) => STEP_FIELDS[s] ?? []));
  const check = (key: keyof ApplicationFields, msg: string | undefined | false) => {
    if (want.has(key) && msg) e[key] = msg;
  };
  const t = (k: keyof ApplicationFields) => String(f[k] ?? '').trim();

  check('ownerName', t('ownerName').length < 2 ? 'Enter your full name' : t('ownerName').length > 80 && 'Name is too long');
  check('ownerPhone', !/^[6-9]\d{9}$/.test(digits(t('ownerPhone'))) && 'Enter a valid 10-digit Indian mobile number');
  check('ownerEmail', !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t('ownerEmail')) ? 'Enter a valid email address (you will use it to log in)' : t('ownerEmail').length > 120 && 'Email is too long');
  check('whatsapp', t('whatsapp') !== '' && !/^[6-9]\d{9}$/.test(digits(t('whatsapp'))) && 'Enter a valid 10-digit WhatsApp number or leave it blank');
  check('turfName', t('turfName').length < 3 ? 'Enter the venue name' : t('turfName').length > 80 && 'Venue name is too long');
  check('area', (!t('area') || t('area') === 'Other') && 'Tell us the area');
  const options = f.sport === undefined ? undefined : venueOptionsFor(t('sport'));
  const includes = (choices: string[], value: string) => choices.some((choice) => choice.toLowerCase() === value.toLowerCase());
  check('sport', f.sport !== undefined && !options && 'Choose a supported sport');
  check('size', (!t('size') || Boolean(options && !includes(options.formats, t('size')))) && 'Choose a venue format for this sport');
  check('address', t('address').length < 10 ? 'Enter the full address with a landmark' : t('address').length > 300 && 'Address is too long');
  check('surface', (!t('surface') || Boolean(options && !includes(options.surfaces, t('surface')))) && 'Choose a surface for this sport');
  check('openTime', !TIME.test(t('openTime')) && 'Enter an opening time');
  check('closeTime', !TIME.test(t('closeTime')) ? 'Enter a closing time' : hoursError(t('openTime'), t('closeTime')) ?? false);
  check('weekdayPrice', price(t('weekdayPrice'), 'weekday rate'));
  check('eveningPrice', price(t('eveningPrice'), 'evening rate') ?? versusWeekday(t('eveningPrice'), t('weekdayPrice'), 'evening'));
  check('weekendPrice', price(t('weekendPrice'), 'weekend rate') ?? versusWeekday(t('weekendPrice'), t('weekdayPrice'), 'weekend'));
  check('description', t('description').length < 20 ? 'Describe your venue in at least 20 characters' : t('description').length > 1000 && 'Keep the description under 1000 characters');
  return e;
}
