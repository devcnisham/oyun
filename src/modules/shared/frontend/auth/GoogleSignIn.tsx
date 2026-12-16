'use client';

import { useSignIn } from '@clerk/nextjs/legacy';
import { useState } from 'react';
import styles from './LoginScreen.module.css';

export default function GoogleSignIn({ role }: { role: 'admin' | 'partner' }) {
  const { signIn } = useSignIn();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function start() {
    if (!signIn || pending) return;
    setPending(true);
    setFailed(false);
    try {
      await signIn.authenticateWithRedirect({
        strategy: 'oauth_google',
        redirectUrl: `/${role}/login/sso-callback`,
        redirectUrlComplete: `/api/${role}/sso`,
        oidcPrompt: 'select_account',
      });
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <>
      <button className={styles.googleButton} type="button" disabled={!signIn || pending} onClick={start}>
        {pending ? 'Connecting to Google…' : 'Continue with Google'}
      </button>
      {failed && <p role="alert">Google sign-in could not start. Please try again.</p>}
      <div id="clerk-captcha" />
    </>
  );
}
