'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { getDb } from '@/modules/shared/database/store';
import { isValidDate } from '@/modules/shared/lib/time';
import { bookingWindow } from '@/modules/web/lib/booking-timing';
import { canCreateCrew, crewDatabase, crewDisplayName, crewsPath, isCrewId, requireCrew, requireCrewAccount } from './crew-access';

function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function crewError(id: string, code: string): never {
  redirect(`${crewsPath}/${id}?error=${code}`);
}

export async function createCrew(form: FormData) {
  const accountId = await requireCrewAccount();
  if (!canCreateCrew(accountId)) notFound();
  const name = String(form.get('name') ?? '').trim();
  if (name.length < 2 || name.length > 80) redirect(`${crewsPath}?error=name`);
  const { data, error } = await crewDatabase().rpc('create_player_crew', {
    p_account: accountId, p_name: name, p_display_name: await crewDisplayName(accountId),
  });
  if (error) throw error;
  redirect(`${crewsPath}/${data}`);
}

export async function createCrewInvite(id: string): Promise<{ url?: string; error?: string }> {
  const { captain, db } = await requireCrew(id);
  if (!captain) notFound();
  const token = randomBytes(32).toString('hex');
  const { error } = await db.from('player_crew_invites').insert({
    crew_id: id, token_hash: tokenHash(token), expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  });
  if (error) return { error: 'Could not create the invite. Try again.' };
  return { url: `${crewsPath}/join?invite=${token}` };
}

export async function joinCrew(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) redirect(`${crewsPath}/join?error=invite`);
  const accountId = await requireCrewAccount(`${crewsPath}/join?invite=${token}`);
  const { data, error } = await crewDatabase().rpc('redeem_player_crew_invite', {
    p_token_hash: tokenHash(token), p_account: accountId, p_display_name: await crewDisplayName(accountId),
  });
  if (error) throw error;
  if (!data) redirect(`${crewsPath}/join?error=invite`);
  redirect(`${crewsPath}/${data}`);
}

export async function planCrewGame(id: string, form: FormData) {
  const { captain, db } = await requireCrew(id);
  if (!captain) notFound();
  const venueId = String(form.get('venue') ?? '');
  const sport = String(form.get('sport') ?? '');
  const date = String(form.get('date') ?? '');
  const time = String(form.get('time') ?? '');
  const minutes = Number(form.get('minutes'));
  const startsAt = Date.parse(`${date}T${time}:00+05:30`);
  const store = await getDb();
  const venue = store.turfs.find(turf => turf.id === venueId && turf.status === 'active');
  if (!venue?.sports.includes(sport) || !isValidDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    || !Number.isInteger(minutes) || minutes < 15 || minutes > 480 || startsAt <= Date.now()) {
    crewError(id, 'plan');
  }
  const { error } = await db.from('player_crew_games').insert({
    crew_id: id, venue_id: venueId, sport,
    starts_at: new Date(startsAt).toISOString(), ends_at: new Date(startsAt + minutes * 60_000).toISOString(),
  });
  if (error) throw error;
  redirect(`${crewsPath}/${id}`);
}

export async function respondToCrewGame(id: string, gameId: string, form: FormData) {
  const { accountId, db } = await requireCrew(id);
  const response = form.get('response');
  if (!isCrewId(gameId) || (response !== 'in' && response !== 'maybe' && response !== 'out')) crewError(id, 'rsvp');
  const { data: game, error: gameError } = await db.from('player_crew_games').select('id').eq('crew_id', id).eq('id', gameId)
    .gt('ends_at', new Date().toISOString()).maybeSingle();
  if (gameError) throw gameError;
  if (!game) crewError(id, 'rsvp');

  const { error } = await db.from('player_crew_rsvps').upsert({ crew_id: id, game_id: gameId, account_id: accountId, response });
  if (error) throw error;
  revalidatePath(`${crewsPath}/${id}`);
}

export async function linkCrewBooking(id: string, gameId: string, form: FormData) {
  const { accountId, captain, db } = await requireCrew(id);
  if (!captain || !isCrewId(gameId)) notFound();
  const { data: game, error: gameError } = await db.from('player_crew_games').select('*').eq('crew_id', id).eq('id', gameId).maybeSingle();
  if (gameError) throw gameError;
  if (!game || Date.parse(game.ends_at) <= Date.now()) crewError(id, 'booking');

  const store = await getDb();
  const booking = store.bookings.find(b => b.id === form.get('booking') && b.accountId === accountId && b.status === 'confirmed');
  if (!booking || booking.turfId !== game.venue_id) crewError(id, 'booking');
  const { startsAt, endsAt } = bookingWindow(booking);
  if (startsAt !== Date.parse(game.starts_at) || endsAt !== Date.parse(game.ends_at)) crewError(id, 'booking');

  // Compare-and-set keeps concurrent submissions from replacing a linked reservation.
  const previous = store.bookings.find(b => b.id === game.booking_id);
  if (previous?.id === booking.id) return;
  const previousWindow = previous && bookingWindow(previous);
  const previousStillMatches = previousWindow && previous.turfId === game.venue_id
    && previousWindow.startsAt === Date.parse(game.starts_at) && previousWindow.endsAt === Date.parse(game.ends_at);
  if (game.booking_id && (!previous || (previousStillMatches && previous.status !== 'cancelled' && previous.status !== 'refunded'))) crewError(id, 'booking');

  const update = db.from('player_crew_games').update({ booking_id: booking.id }).eq('crew_id', id).eq('id', gameId);
  const { data, error } = await (game.booking_id ? update.eq('booking_id', game.booking_id) : update.is('booking_id', null)).select('id').maybeSingle();
  if (error && error.code !== '23505') throw error;
  if (!data) crewError(id, 'booking');
  revalidatePath(`${crewsPath}/${id}`);
}
