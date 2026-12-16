import { AuthenticateWithRedirectCallback } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { clerkEnabled } from '@/modules/shared/lib/clerk';

export default function GoogleCallbackPage() {
  if (!clerkEnabled) redirect('/admin/login');
  return (
    <>
      <AuthenticateWithRedirectCallback
        signInUrl="/admin/login"
        signUpUrl="/admin/login"
        signInForceRedirectUrl="/api/admin/sso"
        signUpForceRedirectUrl="/api/admin/sso"
      />
      <div id="clerk-captcha" />
    </>
  );
}
