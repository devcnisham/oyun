export function countCrewRsvps(votes: { response: string }[], members: number) {
  const counts = {
    in: votes.filter(vote => vote.response === 'in').length,
    maybe: votes.filter(vote => vote.response === 'maybe').length,
    out: votes.filter(vote => vote.response === 'out').length,
  };
  return { ...counts, pending: Math.max(0, members - counts.in - counts.maybe - counts.out) };
}

export type CrewRsvpCounts = ReturnType<typeof countCrewRsvps>;

export type CrewRsvpStatus = keyof CrewRsvpCounts;
type MemberAccount = { account_id: string };
type GameVote = MemberAccount & { game_id: string; response: string };

export function crewResponsesByGame(members: MemberAccount[], votes: GameVote[], gameIds: string[]) {
  return Object.fromEntries(gameIds.map(gameId => {
    const byMember = new Map(votes.filter(vote => vote.game_id === gameId).map(vote => [vote.account_id, vote.response]));
    return [gameId, members.map(({ account_id }): CrewRsvpStatus => {
      const vote = byMember.get(account_id);
      return vote === 'in' || vote === 'maybe' || vote === 'out' ? vote : 'pending';
    })];
  }));
}

export type CrewMemberSummary = { name: string; captain: boolean };

export type CrewLiveSnapshot = {
  members: CrewMemberSummary[];
  totals: Record<string, CrewRsvpCounts>;
  responses: Record<string, CrewRsvpStatus[]>;
};

export function crewMemberSummaries(members: { account_id: string; display_name: string }[], captainId: string): CrewMemberSummary[] {
  return members.map(member => ({ name: member.display_name, captain: member.account_id === captainId }));
}
