import { connection } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { clerkEnabled } from '@/modules/shared/lib/clerk';
import { getDb } from '@/modules/shared/database/store';
import type { Metadata } from 'next';
import { getSettings } from '@/modules/web/database/queries';
import { crewFeatureEnabled, isLocalCrewRequest } from '@/modules/web/backend/crew-access';
import ProfileScreen from '@/modules/web/frontend/main/profile/ProfileScreen';

export const metadata: Metadata = { title: 'Player Passport', robots: { index: false, follow: true } };

export default async function ProfilePage() {
  await connection(); // Keep account HTML request-rendered, including when authentication is disabled locally.
  const s = await getSettings();
  const db = await getDb();
  const accountId = clerkEnabled ? (await auth()).userId : null;
  const player = accountId ? db.players.find(p => p.accountId === accountId) : undefined;
  return <ProfileScreen supportEmail={s.supportEmail} walletBalance={player?.walletBalance ?? null} accountName={player?.name} crewEnabled={(Boolean(accountId) && crewFeatureEnabled()) || await isLocalCrewRequest()} offerCount={db.offers.filter(o => o.active).length} />;
}
