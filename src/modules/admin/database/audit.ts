import { newId } from '@/modules/shared/database/store';
import type { Database } from '@/modules/shared/database/types';

const KEEP = 1000;
const ADMIN = 'admin';

// Only these form fields are copied. Passwords, free text with personal details and result messages stay out.
const LOGGED_FIELDS = ['applicationId', 'turfId', 'partnerId', 'playerId', 'bookingId', 'reviewId', 'id', 'code', 'amount', 'status', 'decision', 'date'];

export function logAdminAction(db: Database, by: string, action: string, fd: FormData) {
  const detail = LOGGED_FIELDS.flatMap((f) => (fd.get(f) ? [`${f}=${String(fd.get(f))}`] : [])).join(' ');
  const list = (db.activity ??= []);
  list.push({ id: newId('act'), partnerId: ADMIN, turfId: '', at: new Date().toISOString(), by, action, detail: detail.slice(0, 200) });
  const mine = list.filter((a) => a.partnerId === ADMIN);
  if (mine.length > KEEP) {
    const drop = new Set(mine.slice(0, mine.length - KEEP).map((a) => a.id));
    db.activity = list.filter((a) => !drop.has(a.id));
  }
}

export function adminActivity(db: Database) {
  return (db.activity ?? []).filter((a) => a.partnerId === ADMIN).reverse();
}

// 'resetPartnerPassword' reads as 'Reset partner password'
export function adminActionLabel(action: string) {
  const words = action.replace(/([A-Z])/g, ' $1').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
