import 'server-only';

import { auth, currentUser } from '@clerk/nextjs/server';
import { cookies, headers } from 'next/headers';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { notFound, redirect } from 'next/navigation';
import { createAdminClient, supabaseConfigured } from '@/modules/shared/database/supabase/admin';
import { clerkEnabled } from '@/modules/shared/lib/clerk';

export const crewsPath = '/profile/crews';

export const crewDevSessionPath = `${crewsPath}/dev-session`;
export const crewDevCookie = 'oyun_crew_dev_role';
const devAccounts = { captain: 'local_captain', member: 'local_member' } as const;

let localClient: SupabaseClient | undefined;

export function localCrewEnabled() {
  return process.env.NODE_ENV === 'development' && process.env.OYUN_CREWS_LOCAL === '1'
    && /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.OYUN_CREWS_LOCAL_API_URL ?? '')
    && Boolean(process.env.OYUN_CREWS_LOCAL_API_KEY);
}

export function isLocalCrewHost(host: string | null) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? '');
}

export async function isLocalCrewRequest() {
  return localCrewEnabled() && isLocalCrewHost((await headers()).get('host'));
}

export function crewDatabase() {
  if (!localCrewEnabled()) return createAdminClient();
  localClient ??= createClient(process.env.OYUN_CREWS_LOCAL_API_URL!, process.env.OYUN_CREWS_LOCAL_API_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(String(input).replace('/rest/v1/', '/'), init) },
  });
  return localClient;
}

export function crewRequestTime() {
  return Date.now();
}

export function crewFeatureEnabled() {
  return process.env.OYUN_CREWS_ENABLED === '1' && clerkEnabled && supabaseConfigured();
}

export function canCreateCrew(accountId: string) {
  if (localCrewEnabled()) return accountId === devAccounts.captain;
  return (process.env.OYUN_CREW_PILOT_ACCOUNTS ?? '').split(',').some(id => id.trim() === accountId);
}

export async function requireCrewAccount(returnTo = crewsPath) {
  if (localCrewEnabled()) {
    if (!(await isLocalCrewRequest())) notFound();
    const role = (await cookies()).get(crewDevCookie)?.value;
    if (role === 'captain' || role === 'member') return devAccounts[role];
    redirect(`${crewDevSessionPath}?returnTo=${encodeURIComponent(returnTo)}`);
  }
  if (!crewFeatureEnabled()) notFound();
  const { userId } = await auth();
  if (!userId) redirect(`/login?redirect_url=${encodeURIComponent(returnTo)}`);
  return userId;
}

export async function crewDisplayName(accountId: string) {
  if (localCrewEnabled()) return accountId === devAccounts.captain ? 'Local Captain' : 'Local Member';
  const user = await currentUser();
  return (user?.fullName?.trim() || user?.username || 'Player').slice(0, 80);
}

export function isCrewId(id: string) {
  return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
}

export async function requireCrew(id: string) {
  if (!isCrewId(id)) notFound();
  const accountId = await requireCrewAccount(`${crewsPath}/${id}`);
  const db = crewDatabase();
  const membership = await db.from('player_crew_members').select('crew_id').eq('crew_id', id).eq('account_id', accountId).maybeSingle();
  if (membership.error) throw membership.error;
  if (!membership.data) notFound();

  const result = await db.from('player_crews').select('id,name,captain_id').eq('id', id).single();
  if (result.error) throw result.error;
  return { accountId, db, crew: result.data, captain: result.data.captain_id === accountId };
}
