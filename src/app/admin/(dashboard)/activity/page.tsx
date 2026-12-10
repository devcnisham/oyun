import type { Metadata } from 'next';
import Pager from '@/modules/shared/frontend/dash/Pager';
import { PageHeader, dash, tableScroll } from '@/modules/shared/frontend/dash/ui';
import { adminActivity, adminActionLabel } from '@/modules/admin/database/audit';
import { getDb } from '@/modules/shared/database/store';
import { paginate } from '@/modules/shared/lib/paginate';
import { formatDateTime } from '@/modules/shared/lib/time';

export const metadata: Metadata = { title: 'Activity log' };

export default async function AdminActivityPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  const paged = paginate(adminActivity(await getDb()), page, 50);

  return (
    <div className={dash.page}>
      <PageHeader title="Activity log" desc="Changes made from the admin console, newest first." />
      <div className={dash.card}>
        {paged.items.length === 0 ? (
          <p className={dash.muted}>Nothing recorded yet.</p>
        ) : (
          <div {...tableScroll}>
            <table className={dash.table}>
              <thead>
                <tr><th>When</th><th>Who</th><th>Action</th><th>Records</th></tr>
              </thead>
              <tbody>
                {paged.items.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateTime(entry.at)}</td>
                    <td>{entry.by}</td>
                    <td className={dash.strong}>{adminActionLabel(entry.action)}</td>
                    <td>{entry.detail || <span className={dash.muted}>None</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager info={paged} basePath="/admin/activity" />
      </div>
    </div>
  );
}
