'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CalculatorEntry } from '@/lib/calculators';

/** Calculator cards. Links keep the loan from the URL, so the same loan opens in each calculator. */
export function CalculatorList({ items, label }: { items: CalculatorEntry[]; label: string }) {
  const [search, setSearch] = useState('');
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only URL read after hydration
    setSearch(window.location.search);
  }, []);
  return (
    <ul aria-label={label} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((c) => (
        <li key={c.name} className="rounded-3xl border border-border-button-default bg-background-primary-default p-4">
          {c.href ? (
            <Link
              href={`${c.href}${search}`}
              className="font-semibold text-primary underline-offset-2 hover:underline"
            >
              {c.name}
            </Link>
          ) : (
            <p className="font-semibold">
              {c.name}{' '}
              <span className="ml-1 rounded bg-background px-1.5 py-0.5 text-xs font-medium text-muted">
                Coming in phase {c.comingInPhase}
              </span>
            </p>
          )}
          <p className="mt-1 text-sm text-muted">{c.description}</p>
        </li>
      ))}
    </ul>
  );
}
