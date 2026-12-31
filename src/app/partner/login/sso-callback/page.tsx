import { AuthenticateWithRedirectCallback } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { clerkEnabled } from '@/modules/shared/lib/clerk';

export default async function GoogleCallbackPage() {
  // Rendered per request: a prebuilt page cannot carry the request's script nonce, so the browser would block it
  await connection();
  if (!clerkEnabled) redirect('/partner/login');
  return (
    <>
      <AuthenticateWithRedirectCallback
        signInUrl="/partner/login"
        signUpUrl="/partner/login"
        signInForceRedirectUrl="/api/partner/sso"
        signUpForceRedirectUrl="/api/partner/sso"
      />
      <div id="clerk-captcha" />
    </>
  );
}
