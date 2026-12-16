import GoogleSignIn from '@/modules/shared/frontend/auth/GoogleSignIn';

export function PartnerSignIn() {
  return <GoogleSignIn role="partner" />;
}

export const PartnerSignUp = PartnerSignIn;
