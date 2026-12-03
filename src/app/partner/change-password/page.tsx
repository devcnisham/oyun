import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { changePassword } from '@/modules/partner/backend/partner-actions';
import { logout } from '@/modules/shared/backend/auth-actions';
import { getPartnerContext } from '@/modules/shared/backend/partner-auth';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { PageHeader, dash } from '@/modules/shared/frontend/dash/ui';

export const metadata: Metadata = { title: 'Set your password' };

export default async function ChangeTemporaryPasswordPage() {
  const ctx = await getPartnerContext();
  if (!ctx) redirect('/partner/login');
  if (!ctx.mustChangePassword) redirect('/partner');

  return (
    <main className={dash.page} style={{ maxWidth: 480, margin: '0 auto', padding: 16 }}>
      <PageHeader title="Set your own password" desc="You signed in with a temporary password. Choose a new one to continue." />
      <div className={dash.card}>
        <ActionForm action={changePassword}>
          <label className={dash.field}>
            <span className={dash.label}>Temporary password</span>
            <input name="current" type="password" required autoComplete="current-password" className={dash.input} />
          </label>
          <label className={dash.field}>
            <span className={dash.label}>New password</span>
            <input name="next" type="password" required minLength={12} autoComplete="new-password" className={dash.input} />
          </label>
          <label className={dash.field}>
            <span className={dash.label}>Repeat new password</span>
            <input name="confirm" type="password" required minLength={12} autoComplete="new-password" className={dash.input} />
          </label>
          <p className={dash.muted}>At least 12 characters.</p>
          <div className={dash.actions}><button className={dash.btn}>Change password</button></div>
        </ActionForm>
      </div>
      <form action={logout.bind(null, 'partner')}>
        <button type="submit" className="btn btn--secondary btn--sm">Log Out</button>
      </form>
    </main>
  );
}
