import { AuthenticateWithRedirectCallback } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { clerkEnabled } from '@/modules/shared/lib/clerk';

export default function GoogleCallbackPage() {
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
