'use client';

import { Children, useId, useState, type ReactNode } from 'react';
import { dash } from '@/modules/shared/frontend/dash/ui';

const initialCount = 3;

export default function MissedCheckIns({ children }: { children: ReactNode }) {
  const rows = Children.toArray(children);
  const [expanded, setExpanded] = useState(false);
  const extraId = useId();

  return (
    <div className={dash.list}>
      {rows.slice(0, initialCount)}
      {rows.length > initialCount && (
        <>
          <div id={extraId} hidden={!expanded}>{rows.slice(initialCount)}</div>
          <button type="button" className={`${dash.btn} ${dash.btnSecondary}`}
            aria-controls={extraId} aria-expanded={expanded}
            onClick={() => setExpanded(value => !value)}>
            {expanded ? 'Show less' : `View more (${rows.length - initialCount})`}
          </button>
        </>
      )}
    </div>
  );
}
