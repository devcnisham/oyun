import { requireCrew } from '@/modules/web/backend/crew-access';
import { countCrewRsvps, crewMemberSummaries, crewResponsesByGame, type CrewLiveSnapshot } from '@/modules/web/lib/crew-rsvp';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, crew, captain } = await requireCrew(id);
  if (!captain) return Response.json(null, { status: 403, headers });

  const [members, games] = await Promise.all([
    db.from('player_crew_members').select('account_id,display_name').eq('crew_id', id).order('display_name').order('account_id'),
    db.from('player_crew_games').select('id').eq('crew_id', id).gt('ends_at', new Date().toISOString()),
  ]);
  if (members.error) throw members.error;
  if (games.error) throw games.error;
  const snapshot: CrewLiveSnapshot = { members: crewMemberSummaries(members.data, crew.captain_id), totals: {}, responses: {} };
  if (!games.data.length) return Response.json(snapshot, { headers });

  const ids = games.data.map(game => game.id);
  const votes = await db.from('player_crew_rsvps').select('game_id,account_id,response').eq('crew_id', id).in('game_id', ids);
  if (votes.error) throw votes.error;
  snapshot.totals = Object.fromEntries(ids.map(gameId => [
    gameId, countCrewRsvps(votes.data.filter(vote => vote.game_id === gameId), snapshot.members.length),
  ]));
  snapshot.responses = crewResponsesByGame(members.data, votes.data, ids);
  return Response.json(snapshot, { headers });
}
