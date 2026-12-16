import { auth, currentUser } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { createSession } from '@/modules/shared/backend/session';
import { clerkEnabled } from '@/modules/shared/lib/clerk';

const ADMIN_GOOGLE_EMAIL = 'devc.nisham@gmail.com';

export async function GET(req: Request) {
  const go = (path: string) => NextResponse.redirect(new URL(path, req.url), {
    headers: { 'Cache-Control': 'no-store' },
  });
  if (!clerkEnabled) return go('/admin/login');
  const session = await auth();
  if (!session.userId || session.sessionStatus !== 'active' || session.actor) return go('/admin/login');

  const user = await currentUser();
  const primary = user?.emailAddresses.find(email => email.id === user.primaryEmailAddressId);
  const verifiedEmail = primary?.verification?.status === 'verified'
    && primary.emailAddress.toLowerCase() === ADMIN_GOOGLE_EMAIL;
  const googleAccount = user?.externalAccounts.some(account =>
    (account.provider === 'google' || account.provider === 'oauth_google')
    && account.emailAddress?.toLowerCase() === ADMIN_GOOGLE_EMAIL
    && account.verification?.status === 'verified',
  );
  if (!verifiedEmail || !googleAccount) return go('/admin/login?google=denied');

  await createSession('admin', 'admin');
  return go('/admin');
}
