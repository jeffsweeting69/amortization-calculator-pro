'use client';

import Link from 'next/link';
import { useState } from 'react';
import { GLOSSARY, termId } from '@/lib/glossary';

const sorted = [...GLOSSARY].sort((a, b) =>
  a.term.localeCompare(b.term, 'en-US', { numeric: true }),
);

export function Glossary() {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? sorted.filter((t) => `${t.term} ${t.definition}`.toLowerCase().includes(needle))
    : sorted;
  return (
    <>
      <div className="mb-4 max-w-sm">
        <label htmlFor="glossary-filter" className="text-sm font-medium">
          Find a term
        </label>
        <input
          id="glossary-filter"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="mt-1 w-full rounded-lg border border-border-button-default bg-surface px-3 py-2 text-sm"
        />
        <p className="mt-1 text-xs text-muted" role="status">
          {shown.length} of {sorted.length} terms
        </p>
      </div>
      <dl className="flex flex-col divide-y divide-border" data-testid="glossary">
        {shown.map((t) => (
          <div key={t.term} id={termId(t.term)} className="scroll-mt-4 py-3">
            <dt className="font-semibold">{t.term}</dt>
            <dd className="mt-1 text-sm leading-relaxed">
              {t.definition}
              {t.see ? (
                <>
                  {' '}
                  <Link
                    href={t.see.href}
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {t.see.label}
                  </Link>
                </>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
