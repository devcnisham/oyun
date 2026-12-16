import GoogleSignIn from '@/modules/shared/frontend/auth/GoogleSignIn';
import LoginScreen from '@/modules/shared/frontend/auth/LoginScreen';
import { clerkEnabled } from '@/modules/shared/lib/clerk';

export default async function AdminLoginPage({ searchParams }: {
  searchParams: Promise<{ google?: string }>;
}) {
  const { google } = await searchParams;
  return <LoginScreen role="admin" social={clerkEnabled ? (
    <>
      {google === 'denied' && <p role="alert">This Google account does not have admin access.</p>}
      <GoogleSignIn role="admin" />
    </>
  ) : undefined} />;
}
