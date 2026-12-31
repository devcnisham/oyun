'use server';

import { bookingCodeFromQr } from '@/modules/shared/lib/booking-qr';
import { cookies } from 'next/headers';
import {
  ValidationError,
  bool,
  int,
  parseTurfProfile,
  phone10,
  required,
  run,
  str,
} from '@/modules/shared/backend/action-utils';
import { generateTempPassword, hashPassword, verifyPassword } from '@/modules/shared/backend/password';
import { AccessError, TURF_COOKIE, getPartnerContext, requirePartnerAction, type PartnerContext } from '@/modules/shared/backend/partner-auth';
import { slotsBySpace, type SpaceSlots } from '@/modules/partner/database/day-plan';
import { buildQuote, turfHours } from '@/modules/shared/lib/pricing';
import { getDb, mutate, newBookingCode, newId } from '@/modules/shared/database/store';
import { addDays, formatHour, formatSlotRange, isSlotInPast, isValidDate, istNow, parseHour, formatDate } from '@/modules/shared/lib/time';
import type { ActionResult, Booking, Database, OfferType, PitchSide, PitchSize, StaffRole, Turf, VenueResource } from '@/modules/shared/database/types';
import { checkInWindow } from '@/modules/partner/backend/checkin-window';
import { mapTurfToResourcesAndBookables } from '@/modules/shared/lib/venue-mapping';
import { withDate, withoutDate } from '@/modules/shared/lib/rain';
import { isOutdoorTurf } from '@/modules/shared/lib/weather';
import { createPlayer, refundDue, rewardCheckIn, walletTxn } from '@/modules/shared/lib/wallet';
import { matchBookings } from '@/modules/shared/lib/booking-search';
import { balanceDue } from '@/modules/shared/lib/reports';
import { byPlayTime, courtsOf, hoursBetween, hoursOf, playingDay, slotConflict, spacesOf } from '@/modules/shared/lib/courts';
import { isV2SlotsActive, v2BlockSlot, v2BookRanges, v2Range, v2UnblockSlot } from '@/modules/shared/database/v2-slots';
import { v2QuoteOf } from '@/modules/shared/database/v2-bookings';
import { sharedRateLimit } from '@/modules/shared/backend/shared-rate-limit';
import { logActivity } from '@/modules/partner/database/activity';

function bookingInTurf(db: Database, ctx: PartnerContext, bookingId: string) {
  const booking = db.bookings.find((b) => b.id === bookingId);
  if (!booking || booking.turfId !== ctx.turf.id) throw new ValidationError('Booking not found');
  return booking;
}

function upsertPlayer(db: Database, name: string, phone: string) {
  return db.players.find((p) => p.phone === phone) ?? createPlayer(db, name, phone);
}

/* ---------- turf switcher ---------- */

export async function switchTurf(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const ctx = await getPartnerContext();
  const turfId = str(fd, 'turfId');
  if (!ctx || !ctx.turfs.some((t) => t.id === turfId)) return { error: 'Turf not found' };
  (await cookies()).set(TURF_COOKIE, turfId, { httpOnly: true, sameSite: 'lax', path: '/partner' });
  return run(() => ({ ok: 'Switched turf' }));
}

/* ---------- own profile & password ---------- */

const MIN_PASSWORD_LENGTH = 12;

// Any signed-in partner or staff member edits their own name and phone (email is the login and is changed by OYUN support)
export async function updateAccount(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await getPartnerContext();
    if (!ctx) throw new AccessError('Your session has expired. Please log in again.');
    const name = required(fd, 'name', 'Name', 80);
    const phone = phone10(fd, 'phone');
    await mutate((db) => {
      const record = ctx.staff ? db.staff.find((x) => x.id === ctx.staff!.id) : db.partners.find((x) => x.id === ctx.partner.id);
      if (!record) throw new ValidationError('Account not found');
      record.name = name;
      record.phone = phone;
    });
    return { ok: 'Profile saved' };
  });
}

// Changes the signed-in user's own password: the current one must be right, and guessing is rate limited
export async function changePassword(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await getPartnerContext();
    if (!ctx) throw new AccessError('Your session has expired. Please log in again.');
    const subject = ctx.staff ? `s:${ctx.staff.id}` : `p:${ctx.partner.id}`;
    // The OYUN operations login is checked against PARTNER_PASSWORD in the hosting settings, not a stored password
    if (!ctx.staff && ctx.partner.id === 'partner_oyun' && process.env.PARTNER_PASSWORD) {
      throw new ValidationError('This account signs in with PARTNER_PASSWORD from the hosting settings. Change it there.');
    }
    if (!(await sharedRateLimit(`partner-pwd:${subject}`, 5, 15 * 60_000))) throw new ValidationError('Too many attempts. Please try again in 15 minutes.');

    const current = str(fd, 'current', 200);
    const next = str(fd, 'next', 200);
    if (next.length < MIN_PASSWORD_LENGTH) throw new ValidationError(`The new password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    if (next !== str(fd, 'confirm', 200)) throw new ValidationError('The two new passwords do not match');
    if (next === current) throw new ValidationError('Choose a password you have not used here');

    return await mutate((db) => {
      const record = ctx.staff ? db.staff.find((x) => x.id === ctx.staff!.id) : db.partners.find((x) => x.id === ctx.partner.id);
      if (!record || !verifyPassword(current, record.passwordHash)) throw new ValidationError('Your current password is not right');
      record.passwordHash = hashPassword(next);
      record.mustChangePassword = false;
      return { ok: 'Password changed. Use it the next time you sign in.' };
    });
  });
}

/* ---------- bookings ---------- */

const dayText = (date: string) => formatDate(date);

// Which court or half the desk chose. Checked against the venue, so a made-up court is refused.
function chosenSpace(turf: Turf, value: string): { courtId?: string; size: PitchSize; side?: PitchSide; label: string } {
  const spaces = spacesOf(turf);
  if (spaces.length === 0) return { size: 'full', label: '' };
  const space = spaces.find((s) => s.value === value);
  if (!space) throw new ValidationError('Pick a court');
  if (!turf.halfPitch) return { courtId: space.value, size: 'full', label: space.label };
  return space.value === '' ? { size: 'full', label: space.label } : { size: 'half', side: space.value as PitchSide, label: space.label };
}

// A block covers one court, or the whole venue when none is chosen
function blockCourt(turf: Turf, value: string) {
  if (!value) return { courtId: undefined, label: '' };
  const court = courtsOf(turf).find((c) => c.id === value);
  if (!court) throw new ValidationError('Pick a court');
  if (isV2SlotsActive()) throw new ValidationError('Single courts cannot be blocked on this booking system yet. Block the whole venue instead.');
  return { courtId: court.id, label: ` · ${court.name}` };
}

function walkInMoney(total: number, mode: 'cash' | 'upi' | 'venue') {
  return mode === 'venue' ? `₹${total} not paid yet` : `collect ₹${total} by ${mode.toUpperCase()}`;
}

export async function createWalkIn(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('bookings');
    const name = required(fd, 'name', 'Customer name', 80);
    const phone = phone10(fd, 'phone');
    const date = required(fd, 'date', 'Date', 10);
    if (!isValidDate(date)) throw new ValidationError('Pick a valid date');
    const hour = int(fd, 'hour', { min: 0, max: 23, label: 'Slot' });
    // 'venue' is a walk-in who has not paid yet; the money is collected, and counted, at check-in
    const chosen = str(fd, 'paymentMode');
    const paymentMode = chosen === 'upi' ? 'upi' : chosen === 'unpaid' ? 'venue' : 'cash';
    const addOns = [...fd.keys()]
      .filter((k) => k.startsWith('addon_'))
      .map((k) => ({ id: k.slice(6), qty: Number(fd.get(k)) || 0 }));

    const space = chosenSpace(ctx.turf, str(fd, 'space'));
    const where = space.label ? ` · ${space.label}` : '';

    if (isV2SlotsActive()) {
      if (space.courtId) throw new ValidationError('Single courts cannot be booked on this booking system yet.');
      const durationMinutes = Math.max(15, Math.min(240, Number(fd.get('durationMinutes')) || 60));
      const startMinute = Math.max(0, Math.min(45, Number(fd.get('minute')) || 0));
      return await v2WalkIn(ctx, { name, phone, date, hour, paymentMode, addOns, durationMinutes, startMinute });
    }

    return await mutate((db) => {
      const quote = buildQuote(db, { turfId: ctx.turf.id, date, hour, addOns, phone, source: 'walk_in', courtId: space.courtId, size: space.size, side: space.side }, istNow());
      if (!quote) throw new ValidationError('Turf not found');
      if (quote.slotError) throw new ValidationError(quote.slotError);

      const player = upsertPlayer(db, name, phone);
      const durationMinutes = Math.max(15, Math.min(240, Number(fd.get('durationMinutes')) || 60));
      const startMinute = Math.max(0, Math.min(45, Number(fd.get('minute')) || 0));
      const booking: Booking = {
        id: newId('bk'),
        code: newBookingCode(db),
        turfId: ctx.turf.id,
        date,
        hour,
        timeLabel: formatSlotRange(hour, durationMinutes, startMinute),
        durationMinutes,
        startMinute,
        ...(space.courtId ? { courtId: space.courtId } : {}),
        ...(space.side ? { pitch: space.side } : {}),
        customerName: name,
        customerPhone: phone,
        playerId: player.id,
        source: 'walk_in',
        createdBy: ctx.userName,
        addOns: quote.addOns,
        pricing: quote.breakdown,
        paymentMode,
        amountPaid: paymentMode === 'venue' ? 0 : quote.breakdown.total,
        status: 'confirmed',
        checkedInAt: null,
        createdAt: new Date().toISOString(),
      };
      db.bookings.push(booking);
      logActivity(db, ctx, 'Walk-in booking', `${name} · ${date} ${booking.timeLabel}${where} · ${walkInMoney(quote.breakdown.total, paymentMode)}`);
      return { ok: `Walk-in booked: ${name}, ${dayText(date)}, ${booking.timeLabel}${where} — ${walkInMoney(quote.breakdown.total, paymentMode)}. Code ${booking.code}` };
    });
  });
}

// A walk-in with v2 slots: price it, then book the range in oyun (the guard against double bookings) with
// the price already paid at the desk, and record the player and the activity.
async function v2WalkIn(
  ctx: PartnerContext,
  input: {
    name: string;
    phone: string;
    date: string;
    hour: number;
    paymentMode: 'cash' | 'upi' | 'venue';
    addOns: { id: string; qty: number }[];
    durationMinutes: number;
    startMinute: number;
  }
): Promise<ActionResult> {
  const { name, phone, date, hour, paymentMode, durationMinutes, startMinute } = input;
  const quote = buildQuote(await getDb(), { turfId: ctx.turf.id, date, hour, addOns: input.addOns, phone, source: 'walk_in' }, istNow());
  if (!quote) throw new ValidationError('Turf not found');
  if (quote.slotError) throw new ValidationError(quote.slotError);

  const player = await mutate((db) => upsertPlayer(db, name, phone).id);
  const booking: Booking = {
    id: newId('bk'),
    code: '',
    turfId: ctx.turf.id,
    date,
    hour,
    timeLabel: formatSlotRange(hour, durationMinutes, startMinute),
    durationMinutes,
    startMinute,
    customerName: name,
    customerPhone: phone,
    playerId: player,
    source: 'walk_in',
    createdBy: ctx.userName,
    addOns: quote.addOns,
    pricing: quote.breakdown,
    paymentMode,
    amountPaid: paymentMode === 'venue' ? 0 : quote.breakdown.total,
    status: 'confirmed',
    checkedInAt: null,
    createdAt: new Date().toISOString(),
  };
  const openHour = parseHour(ctx.turf.openTime);
  const booked = await v2BookRanges({
    turfId: ctx.turf.id,
    ranges: [v2Range(date, hour, startMinute, durationMinutes, openHour)],
    name,
    phone,
    quote: v2QuoteOf(booking),
    allowPast: true,
    date,
  });
  if (!booked) throw new Error('[walk-in] could not reach the booking service');
  if (!booked.ok) throw new ValidationError(booked.error);
  await mutate((db) => {
    logActivity(db, ctx, 'Walk-in booking', `${name} · ${date} ${booking.timeLabel} · ${walkInMoney(quote.breakdown.total, paymentMode)}`);
  });
  return { ok: `Walk-in booked: ${name}, ${booking.timeLabel} — ${walkInMoney(quote.breakdown.total, paymentMode)}. Code ${booked.code}` };
}

export async function cancelBooking(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('bookings');
    return await mutate((db) => {
      const booking = bookingInTurf(db, ctx, str(fd, 'bookingId'));
      if (booking.status !== 'confirmed') throw new ValidationError('Only upcoming bookings can be cancelled');
      // Online payments, and anything paid from the wallet, go back to the player's wallet
      const refund = refundDue(booking);
      // Money taken at the desk cannot go back through the wallet; say so, or the player is left short
      const deskCash = (booking.cashCollected?.amount ?? 0) || (booking.source === 'walk_in' ? booking.amountPaid : 0);
      const giveBack = deskCash > 0 ? ` Give back the ₹${deskCash} taken at the desk.` : '';
      if (booking.source === 'online' && refund > 0 && booking.playerId) {
        const player = db.players.find((p) => p.id === booking.playerId);
        if (player) walletTxn(db, player, refund, 'refund', `Booking ${booking.code} cancelled by the turf`, booking.id);
        booking.status = 'refunded';
        logActivity(db, ctx, 'Cancelled and refunded', `${booking.customerName} · ${booking.date} ${booking.timeLabel} · ₹${refund} to wallet`);
        return { ok: `Cancelled. ₹${refund} refunded to ${booking.customerName}'s wallet.${giveBack}` };
      }
      booking.status = 'cancelled';
      logActivity(db, ctx, 'Cancelled booking', `${booking.customerName} · ${booking.date} ${booking.timeLabel}`);
      return { ok: `Booking cancelled.${giveBack}` };
    });
  });
}

/* ---------- check-in ---------- */

export async function checkInBooking(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('checkin');
    const raw = bookingCodeFromQr(str(fd, 'code'));
    if (!raw && !str(fd, 'bookingId')) throw new ValidationError('Enter a valid booking code');
    const code = raw.startsWith('SA-') ? raw : `SA-${raw}`;
    const bookingId = str(fd, 'bookingId');
    const { date: today, hour, minute } = istNow();

    return await mutate((db) => {
      const booking = bookingId
        ? db.bookings.find((b) => b.id === bookingId)
        : db.bookings.find((b) => b.code === code);
      if (!booking) throw new ValidationError(`No booking found for ${code}`);
      if (booking.turfId !== ctx.turf.id) {
        const other = db.turfs.find((t) => t.id === booking.turfId);
        throw new ValidationError(`This booking is for ${other?.name ?? 'another turf'}`);
      }
      if (booking.status === 'checked_in') throw new ValidationError(`${booking.customerName} is already checked in`);
      if (booking.status !== 'confirmed') throw new ValidationError(`This booking is ${booking.status.replace('_', ' ')}`);
      const openHour = parseHour(ctx.turf.openTime);
      const isAfterMidnight = openHour > 0 && booking.hour < openHour;
      const expectedCalendarDate = isAfterMidnight ? addDays(booking.date, 1) : booking.date;
      if (today !== expectedCalendarDate && booking.date !== today) {
        throw new ValidationError(`This booking is for ${dayText(booking.date)}, not today`);
      }
      const win = checkInWindow(
        booking.hour,
        { hour, minute },
        booking.durationMinutes ?? 60,
        booking.startMinute ?? 0,
        openHour
      );
      if (win === 'early') throw new ValidationError(`Check-in for ${booking.timeLabel} opens an hour before the slot`);
      if (win === 'late') throw new ValidationError(`The ${booking.timeLabel} slot has ended`);

      // Money owed at the venue is only counted once the desk says it took it
      const due = balanceDue(booking);
      if (due > 0 && !bool(fd, 'cashCollected')) {
        return { error: `₹${due} is due from ${booking.customerName}. Collect it, then confirm to check them in.`, data: { due: String(due), code: booking.code } };
      }

      booking.status = 'checked_in';
      booking.checkedInAt = new Date().toISOString();
      if (due > 0) booking.cashCollected = { amount: due, at: booking.checkedInAt, by: ctx.userName };
      logActivity(db, ctx, 'Checked in', `${booking.customerName} · ${booking.date} ${booking.timeLabel}${due > 0 ? ` · ₹${due} collected` : ''}`);
      const rewards = rewardCheckIn(db, booking);
      // Pay-at-venue bookings are settled at the desk on check-in
      if (booking.paymentMode === 'venue') booking.amountPaid = booking.pricing.total;
      return {
        ok: `✓ ${booking.customerName} checked in for ${booking.timeLabel}${due > 0 ? ` — ₹${due} collected` : ''}${rewards.length ? ` · ${rewards.join(', ')}` : ''}`,
      };
    });
  });
}

// The desk has taken the rest of the money, before the player is checked in
export async function markPaid(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('checkin');
    return await mutate((db) => {
      const booking = bookingInTurf(db, ctx, str(fd, 'bookingId'));
      const due = balanceDue(booking);
      if (due <= 0) throw new ValidationError('Nothing is due on this booking');
      booking.cashCollected = { amount: due, at: new Date().toISOString(), by: ctx.userName };
      if (booking.paymentMode === 'venue') booking.amountPaid = booking.pricing.total;
      logActivity(db, ctx, 'Marked paid', `${booking.customerName} · ${booking.date} ${booking.timeLabel} · ₹${due}`);
      return { ok: `₹${due} marked as paid` };
    });
  });
}

export async function markNoShow(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('checkin');
    return await mutate((db) => {
      const booking = bookingInTurf(db, ctx, str(fd, 'bookingId'));
      if (booking.status !== 'confirmed') throw new ValidationError('Only confirmed bookings can be marked as no-show');
      if (!isSlotInPast(booking.date, booking.hour, istNow(), parseHour(ctx.turf.openTime), false, booking.startMinute ?? 0)) {
        throw new ValidationError('You can mark a no-show once the slot has started');
      }
      booking.status = 'no_show';
      logActivity(db, ctx, 'Marked no-show', `${booking.customerName} · ${booking.date} ${booking.timeLabel}`);
      return { ok: 'Marked as no-show' };
    });
  });
}

// The player came, but nobody checked them in before the slot ended. Without this the desk could only call it a no-show.
const PLAYED_WITHIN_DAYS = 7;

export async function markPlayed(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('checkin');
    return await mutate((db) => {
      const booking = bookingInTurf(db, ctx, str(fd, 'bookingId'));
      if (booking.status !== 'confirmed') throw new ValidationError('Only bookings nobody has checked in can be marked as played');
      const now = istNow();
      const last = hoursOf(booking).at(-1)!;
      if (!isSlotInPast(booking.date, last, now, parseHour(ctx.turf.openTime), true, booking.startMinute ?? 0)) throw new ValidationError('This slot is not over yet. Check the player in instead.');
      if (booking.date < addDays(now.date, -PLAYED_WITHIN_DAYS)) throw new ValidationError(`Bookings can be marked as played for ${PLAYED_WITHIN_DAYS} days`);
      const due = balanceDue(booking);
      const at = new Date().toISOString();
      booking.status = 'checked_in';
      booking.checkedInAt = at;
      if (due > 0) {
        booking.cashCollected = { amount: due, at, by: ctx.userName };
        if (booking.paymentMode === 'venue') booking.amountPaid = booking.pricing.total;
      }
      logActivity(db, ctx, 'Marked as played', `${booking.customerName} · ${booking.date} ${booking.timeLabel}${due > 0 ? ` · ₹${due} collected` : ''}`);
      rewardCheckIn(db, booking);
      return { ok: `${booking.customerName} marked as played` };
    });
  });
}

/* ---------- slots ---------- */

// Free slots for the walk-in form: the owner's own turf, any status, and the hour that has just started
export async function getWalkInSlots(date: string): Promise<SpaceSlots[]> {
  const ctx = await requirePartnerAction('bookings');
  if (!isValidDate(String(date))) return [];
  return slotsBySpace(await getDb(), ctx.turf, String(date), istNow());
}

export interface BookingHit {
  id: string;
  name: string;
  phone: string;
  code: string;
  when: string;
  status: string;
  view: 'today' | 'upcoming' | 'past' | 'cancelled';
}

// The top bar search: a few matching bookings for this venue, as the person types
export async function searchBookings(query: string): Promise<BookingHit[]> {
  const ctx = await requirePartnerAction('bookings');
  const db = await getDb();
  const today = playingDay(ctx.turf, istNow());
  return matchBookings(db.bookings.filter((b) => b.turfId === ctx.turf.id), String(query).slice(0, 60)).map((b) => ({
    id: b.id,
    name: b.customerName,
    phone: b.customerPhone,
    code: b.code,
    when: `${formatDate(b.date, { day: 'numeric', month: 'short' })} · ${b.timeLabel}`,
    status: b.status.replace(/_/g, ' '),
    view: ['cancelled', 'refunded'].includes(b.status) ? 'cancelled' : b.date === today ? 'today' : b.date > today ? 'upcoming' : 'past',
  }));
}

export async function blockSlot(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('slots');
    const date = required(fd, 'date', 'Date', 10);
    if (!isValidDate(date)) throw new ValidationError('Pick a valid date');
    const hour = int(fd, 'hour', { min: 0, max: 23, label: 'Slot' });
    const reason = required(fd, 'reason', 'Reason', 120);
    if (!turfHours(ctx.turf).includes(hour)) throw new ValidationError(`${ctx.turf.name} is not open at ${formatHour(hour)}`);
    if (isSlotInPast(date, hour, istNow(), parseHour(ctx.turf.openTime), true)) throw new ValidationError('That slot is already over');
    const { courtId, label } = blockCourt(ctx.turf, str(fd, 'courtId'));
    const done = `Blocked ${formatHour(hour)} on ${dayText(date)}${label}`;

    if (isV2SlotsActive()) {
      const v2Res = await v2BlockSlot(ctx.turf.id, date, hour, reason);
      if (!v2Res) throw new Error('[block] could not reach the booking service');
      if (!v2Res.ok) throw new ValidationError(v2Res.error);
      return await mutate((db) => {
        logActivity(db, ctx, 'Blocked a slot', `${date} ${formatHour(hour)}${label} · ${reason}`);
        return { ok: done };
      });
    }

    return await mutate((db) => {
      const conflict = slotConflict(db, { turfId: ctx.turf.id, date, hour, courtId });
      if (conflict === 'booked') throw new ValidationError('This slot already has a booking — cancel it first');
      if (conflict === 'blocked') throw new ValidationError('This slot is already blocked');
      db.blocks.push({ id: newId('block'), turfId: ctx.turf.id, date, hour, ...(courtId ? { courtId } : {}), reason, createdBy: ctx.userName, createdAt: new Date().toISOString() });
      logActivity(db, ctx, 'Blocked a slot', `${date} ${formatHour(hour)}${label} · ${reason}`);
      return { ok: done };
    });
  });
}

// Block many slots at once: a date range, optional weekdays (recurring), and an hour range. Slots that are over, already
// blocked, outside opening hours or booked are skipped and counted, never overwritten.
export async function blockRange(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('slots');
    const from = required(fd, 'from', 'From date', 10);
    const to = required(fd, 'to', 'To date', 10);
    if (!isValidDate(from) || !isValidDate(to)) throw new ValidationError('Pick valid dates');
    if (to < from) throw new ValidationError('The end date is before the start date');
    const today = playingDay(ctx.turf, istNow());
    const start = from < today ? today : from;
    if (to < today) throw new ValidationError('Those dates have already passed');
    const hourFrom = int(fd, 'hourFrom', { min: 0, max: 23, label: 'Start time' });
    const hourTo = int(fd, 'hourTo', { min: 1, max: 24, label: 'End time' });
    const open = hoursBetween(ctx.turf, hourFrom, hourTo);
    if (open.length === 0) throw new ValidationError('The end time must be after the start time, and within your opening hours');
    const { courtId, label } = blockCourt(ctx.turf, str(fd, 'courtId'));
    const reason = required(fd, 'reason', 'Reason', 120);
    const weekdays = fd.getAll('weekday').map((w) => Number(w)).filter((w) => Number.isInteger(w) && w >= 0 && w <= 6);

    const dates: string[] = [];
    for (let d = start; d <= to && dates.length < 93; d = addDays(d, 1)) {
      if (weekdays.length === 0 || weekdays.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) dates.push(d);
    }
    if (dates.length === 0) throw new ValidationError('No dates match those days of the week');
    if (dates.length * open.length > 500) throw new ValidationError('That is too many slots at once. Shorten the range.');

    // Slots the v2 booking system rejects (already booked there) are skipped like any other conflict
    const v2Rejected = new Set<string>();
    if (isV2SlotsActive()) {
      for (const d of dates) {
        for (const h of open) {
          const res = await v2BlockSlot(ctx.turf.id, d, h, reason);
          if (!res || !res.ok) v2Rejected.add(`${d}|${h}`);
        }
      }
    }

    if (isV2SlotsActive()) {
      const total = dates.length * open.length;
      const skipped = v2Rejected.size;
      const blocked = total - skipped;
      if (blocked === 0) throw new ValidationError(`Nothing blocked: all ${skipped} slots were already over, booked or blocked`);
      return await mutate((db) => {
        logActivity(db, ctx, 'Bulk blocked slots', `${blocked} slot${blocked === 1 ? '' : 's'}${label} · ${from} to ${to} · ${reason}`);
        return { ok: `Blocked ${blocked} slot${blocked === 1 ? '' : 's'}${skipped ? ` (${skipped} skipped: already over, booked or blocked)` : ''}` };
      });
    }

    return await mutate((db) => {
      let blocked = 0;
      let skipped = 0;
      const now = new Date().toISOString();
      for (const d of dates) {
        for (const h of open) {
          const over = isSlotInPast(d, h, istNow(), parseHour(ctx.turf.openTime), true);
          const conflict = over || slotConflict(db, { turfId: ctx.turf.id, date: d, hour: h, courtId }) !== null;
          if (conflict) {
            skipped++;
            continue;
          }
          db.blocks.push({ id: newId('block'), turfId: ctx.turf.id, date: d, hour: h, ...(courtId ? { courtId } : {}), reason, createdBy: ctx.userName, createdAt: now });
          blocked++;
        }
      }
      if (blocked === 0) throw new ValidationError(`Nothing blocked: all ${skipped} slots were already over, booked or blocked`);
      logActivity(db, ctx, 'Bulk blocked slots', `${blocked} slot${blocked === 1 ? '' : 's'}${label} · ${from} to ${to} · ${reason}`);
      return { ok: `Blocked ${blocked} slot${blocked === 1 ? '' : 's'}${skipped ? ` (${skipped} skipped: already over, booked or blocked)` : ''}` };
    });
  });
}

export async function unblockSlot(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('slots');
    const id = str(fd, 'blockId');
    if (isV2SlotsActive()) {
      const removed = await v2UnblockSlot(id, ctx.turf.id);
      if (!removed.ok) throw new ValidationError(removed.error);
      return await mutate((db) => {
        logActivity(db, ctx, 'Reopened a slot', `${removed.date} ${formatHour(removed.hour)}`);
        return { ok: 'Slot reopened' };
      });
    }
    return await mutate((db) => {
      const before = db.blocks.length;
      const gone = db.blocks.find((b) => b.id === id && b.turfId === ctx.turf.id);
      db.blocks = db.blocks.filter((b) => !(b.id === id && b.turfId === ctx.turf.id));
      if (db.blocks.length === before) throw new ValidationError('Block not found');
      if (gone) logActivity(db, ctx, 'Reopened a slot', `${gone.date} ${formatHour(gone.hour)}`);
      return { ok: 'Slot reopened' };
    });
  });
}

/* ---------- rain policy ---------- */

// The owner or desk marks their own outdoor turf as rained out for a date (or clears it). While it is on, players
// with a booking that day can cancel without the 2 hour cutoff and get a full wallet refund. Only ever the turf
// of the signed-in context: there is no turf id in the form.
export async function setRainOut(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('slots');
    const date = required(fd, 'date', 'Date', 10);
    if (!isValidDate(date)) throw new ValidationError('Pick a valid date');
    const clear = str(fd, 'mode') === 'clear';
    const today = istNow().date;
    if (!clear && date < today) throw new ValidationError('That date has already passed');
    if (!clear && !isOutdoorTurf(ctx.turf)) throw new ValidationError('Rain policy only applies to outdoor turfs');
    return await mutate((db) => {
      const turf = db.turfs.find((t) => t.id === ctx.turf.id);
      if (!turf) throw new ValidationError('Turf not found');
      turf.rainOutDates = clear ? withoutDate(turf.rainOutDates, date) : withDate(turf.rainOutDates, date, today);
      return { ok: clear ? `Rain cleared for ${dayText(date)}` : `Marked as rained out on ${dayText(date)}. Players can cancel for a full wallet refund.` };
    });
  });
}

/* ---------- pricing ---------- */

export async function savePricing(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('pricing');
    const peakStartHour = int(fd, 'peakStartHour', { min: 0, max: 23, label: 'Peak start' });
    const peakEndHour = int(fd, 'peakEndHour', { min: 1, max: 24, label: 'Peak end' });
    if (peakEndHour <= peakStartHour) throw new ValidationError('Peak end must be after peak start');
    const rules = {
      peakEnabled: bool(fd, 'peakEnabled'),
      peakStartHour,
      peakEndHour,
      peakPercent: int(fd, 'peakPercent', { min: 0, max: 200, label: 'Peak markup' }),
      weekendEnabled: bool(fd, 'weekendEnabled'),
      weekendPercent: int(fd, 'weekendPercent', { min: 0, max: 200, label: 'Weekend markup' }),
      lastMinuteEnabled: bool(fd, 'lastMinuteEnabled'),
      lastMinuteHours: int(fd, 'lastMinuteHours', { min: 1, max: 12, label: 'Last-minute window' }),
      lastMinutePercent: int(fd, 'lastMinutePercent', { min: 0, max: 90, label: 'Last-minute discount' }),
    };
    const pricePerHour = int(fd, 'pricePerHour', { min: 100, max: 20000, label: 'Base price' });
    await mutate((db) => {
      db.pricing[ctx.turf.id] = rules;
      const turf = db.turfs.find((t) => t.id === ctx.turf.id);
      if (turf) turf.pricePerHour = pricePerHour;
      logActivity(db, ctx, 'Changed pricing', `Base ₹${pricePerHour}/hr`);
    });
    return { ok: 'Pricing saved. New prices apply to bookings from now on.' };
  });
}

/* ---------- offers ---------- */

export async function createOffer(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('offers');
    const type: OfferType = str(fd, 'type') === 'first_time' ? 'first_time' : 'happy_hour';
    const title = required(fd, 'title', 'Offer name', 40);
    const percentOff = int(fd, 'percentOff', { min: 1, max: 90, label: 'Discount' });
    let startHour = 0;
    let endHour = 24;
    if (type === 'happy_hour') {
      startHour = int(fd, 'startHour', { min: 0, max: 23, label: 'Start hour' });
      endHour = int(fd, 'endHour', { min: 1, max: 24, label: 'End hour' });
      if (endHour <= startHour) throw new ValidationError('End hour must be after start hour');
    }
    await mutate((db) => {
      db.offers.push({ id: newId('offer'), turfId: ctx.turf.id, type, title, percentOff, startHour, endHour, active: true, createdAt: new Date().toISOString() });
    });
    return { ok: `Offer "${title}" is live` };
  });
}

export async function toggleOffer(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('offers');
    return await mutate((db) => {
      const offer = db.offers.find((o) => o.id === str(fd, 'offerId') && o.turfId === ctx.turf.id);
      if (!offer) throw new ValidationError('Offer not found');
      offer.active = !offer.active;
      return { ok: offer.active ? 'Offer resumed' : 'Offer paused' };
    });
  });
}

export async function deleteOffer(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('offers');
    await mutate((db) => {
      db.offers = db.offers.filter((o) => !(o.id === str(fd, 'offerId') && o.turfId === ctx.turf.id));
    });
    return { ok: 'Offer deleted' };
  });
}

/* ---------- add-ons ---------- */

export async function saveAddOn(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('addons');
    const id = str(fd, 'addOnId');
    const name = required(fd, 'name', 'Name', 60);
    const price = int(fd, 'price', { min: 0, max: 10000, label: 'Price' });
    return await mutate((db) => {
      if (id) {
        const addOn = db.addOns.find((a) => a.id === id && a.turfId === ctx.turf.id);
        if (!addOn) throw new ValidationError('Add-on not found');
        addOn.name = name;
        addOn.price = price;
        return { ok: 'Add-on updated' };
      }
      db.addOns.push({ id: newId('addon'), turfId: ctx.turf.id, name, price, active: true });
      return { ok: `${name} added to checkout` };
    });
  });
}

export async function toggleAddOn(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('addons');
    return await mutate((db) => {
      const addOn = db.addOns.find((a) => a.id === str(fd, 'addOnId') && a.turfId === ctx.turf.id);
      if (!addOn) throw new ValidationError('Add-on not found');
      addOn.active = !addOn.active;
      return { ok: addOn.active ? 'Shown at checkout' : 'Hidden from checkout' };
    });
  });
}

export async function deleteAddOn(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('addons');
    await mutate((db) => {
      db.addOns = db.addOns.filter((a) => !(a.id === str(fd, 'addOnId') && a.turfId === ctx.turf.id));
    });
    return { ok: 'Add-on deleted' };
  });
}

/* ---------- staff ---------- */

function emailTaken(db: Database, email: string) {
  return db.partners.some((p) => p.email === email) || db.staff.some((s) => s.email === email);
}

export async function createStaff(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('staff');
    const name = required(fd, 'name', 'Name', 80);
    const email = required(fd, 'email', 'Email', 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError('Enter a valid email');
    const phone = phone10(fd, 'phone');
    const role: StaffRole = str(fd, 'role') === 'manager' ? 'manager' : 'front_desk';
    const password = generateTempPassword();
    await mutate((db) => {
      if (emailTaken(db, email)) throw new ValidationError('This email is already in use');
      db.staff.push({ id: newId('staff'), partnerId: ctx.partner.id, name, email, phone, role, passwordHash: hashPassword(password), mustChangePassword: true, createdAt: new Date().toISOString() });
      logActivity(db, ctx, 'Added staff', `${name} · ${role === 'manager' ? 'Manager' : 'Front desk'}`);
    });
    return { ok: `${name} can now log in at /partner/login with ${email} and temporary password: ${password}` };
  });
}

export async function resetStaffPassword(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('staff');
    const password = generateTempPassword();
    return await mutate((db) => {
      const staff = db.staff.find((s) => s.id === str(fd, 'staffId') && s.partnerId === ctx.partner.id);
      if (!staff) throw new ValidationError('Staff member not found');
      staff.passwordHash = hashPassword(password);
      staff.mustChangePassword = true;
      return { ok: `New password for ${staff.name}: ${password}` };
    });
  });
}

export async function deleteStaff(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('staff');
    await mutate((db) => {
      const removed = db.staff.find((s) => s.id === str(fd, 'staffId') && s.partnerId === ctx.partner.id);
      db.staff = db.staff.filter((s) => !(s.id === str(fd, 'staffId') && s.partnerId === ctx.partner.id));
      if (removed) logActivity(db, ctx, 'Removed staff', removed.name);
    });
    return { ok: 'Staff access removed' };
  });
}

/* ---------- turf profile & business ---------- */

export async function updateTurfProfile(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('turf');
    const profile = parseTurfProfile(fd);
    await mutate((db) => {
      const turf = db.turfs.find((t) => t.id === ctx.turf.id);
      if (turf) Object.assign(turf, profile);
    });
    return { ok: 'Turf details saved — they are live on your public page' };
  });
}

export async function updateBusiness(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('payouts');
    const gstin = str(fd, 'gstin', 15).toUpperCase();
    if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin)) throw new ValidationError('GSTIN format looks wrong (15 characters, e.g. 29ABCDE1234F1Z5)');
    await mutate((db) => {
      const partner = db.partners.find((p) => p.id === ctx.partner.id);
      if (partner) {
        partner.business = {
          legalName: required(fd, 'legalName', 'Legal name', 120),
          gstin,
          address: required(fd, 'address', 'Billing address', 300),
        };
      }
    });
    return { ok: 'Business details saved — used on all invoices' };
  });
}

/* ---------- courts ---------- */

const MAX_COURTS = 30;

// The venue with its list of courts. A venue that never had one starts with the court it already is.
function venueWithCourts(db: Database, ctx: PartnerContext) {
  const turf = db.turfs.find((t) => t.id === ctx.turf.id);
  if (!turf) throw new ValidationError('Venue not found');
  if (turf.halfPitch) throw new ValidationError('This venue is one pitch that splits into halves, so its halves are its courts.');
  if (!turf.resources?.length) {
    const [main] = mapTurfToResourcesAndBookables(turf).resources;
    turf.resources = [{ ...main, sport: turf.sports[0] }];
  }
  return turf as Turf & { resources: VenueResource[] };
}

function courtFields(fd: FormData, turf: Turf & { resources: VenueResource[] }, id?: string) {
  const name = required(fd, 'name', 'Court name', 60);
  if (turf.resources.some((r) => r.active && r.id !== id && r.name.toLowerCase() === name.toLowerCase())) throw new ValidationError(`You already have a court called ${name}`);
  const sport = str(fd, 'sport', 40);
  return { name, sport: sport || turf.sports[0], pricePerHour: int(fd, 'pricePerHour', { min: 50, max: 20000, label: 'Price an hour' }) };
}

export async function addCourtResource(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('turf');
    return await mutate((db) => {
      const turf = venueWithCourts(db, ctx);
      if (turf.resources.filter((r) => r.active).length >= MAX_COURTS) throw new ValidationError(`A venue can have up to ${MAX_COURTS} courts`);
      const fields = courtFields(fd, turf);
      turf.resources.push({ id: newId('court'), venueId: turf.id, sort: Math.max(...turf.resources.map((r) => r.sort)) + 1, active: true, ...fields });
      logActivity(db, ctx, 'Added a court', fields.name);
      return { ok: `${fields.name} added. The desk can book it now.` };
    });
  });
}

export async function updateCourtResource(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('turf');
    return await mutate((db) => {
      const turf = venueWithCourts(db, ctx);
      const court = turf.resources.find((r) => r.active && r.id === str(fd, 'resourceId'));
      if (!court) throw new ValidationError('Court not found');
      Object.assign(court, courtFields(fd, turf, court.id));
      logActivity(db, ctx, 'Changed a court', court.name);
      return { ok: `${court.name} saved` };
    });
  });
}

export async function deleteCourtResource(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await requirePartnerAction('turf');
    return await mutate((db) => {
      const turf = venueWithCourts(db, ctx);
      const court = turf.resources.find((r) => r.active && r.id === str(fd, 'resourceId'));
      if (!court) throw new ValidationError('Court not found');
      if (turf.resources.filter((r) => r.active).length <= 1) throw new ValidationError('A venue needs at least one court');
      const today = playingDay(ctx.turf, istNow());
      const next = db.bookings
        .filter((b) => b.turfId === turf.id && b.courtId === court.id && b.status === 'confirmed' && b.date >= today)
        .sort(byPlayTime(turf))[0];
      if (next) throw new ValidationError(`${court.name} is booked on ${dayText(next.date)}, ${next.timeLabel}. Cancel its upcoming bookings first.`);
      // Kept, switched off, so past bookings still say where they were played
      court.active = false;
      db.blocks = db.blocks.filter((b) => !(b.turfId === turf.id && b.courtId === court.id && b.date >= today));
      logActivity(db, ctx, 'Removed a court', court.name);
      return { ok: `${court.name} removed` };
    });
  });
}
