'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useState } from 'react';
import { localToday } from '@/lib/today';
import { calculatorTitle, isLoanWorkspace, normalizePath } from '@/lib/pages';

const link = 'font-medium text-primary underline-offset-2 hover:underline';

/**
 * "Save this scenario" on every calculator page. The page's state is already in its address,
 * so saving stores the address (page and query) in this browser, with a name.
 */
export function SaveScenarioBar() {
  const path = normalizePath(usePathname() || '/');
  return <Bar key={path} path={path} />;
}

function Bar({ path }: { path: string }) {
  const title = calculatorTitle(path);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const inputId = useId();

  if (!title) return null;
  const loan = isLoanWorkspace(path);

  const start = () => {
    setName(`${title}, ${localToday()}`);
    setStatus('idle');
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    try {
      // Loaded on demand so pages without a save do not carry the storage code.
      const { newId, putScenario } = await import('@/lib/storage');
      await putScenario({
        id: newId(),
        name: name.trim().slice(0, 120) || title,
        path,
        query: window.location.search.replace(/^\?/, '').slice(0, 8000),
        page: title,
        notes: '',
        createdAt: now,
        updatedAt: now,
      });
      setStatus('saved');
      setOpen(false);
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-sm print:hidden">
      {status === 'saved' ? (
        <p role="status" className="text-success-ink">
          Saved in this browser.{' '}
          <Link href="/scenarios/" className={link}>
            See saved scenarios
          </Link>
        </p>
      ) : null}
      {status === 'error' ? (
        <p role="alert" className="text-error-ink">
          This browser could not save. Private windows sometimes block storage.
        </p>
      ) : null}
      {open ? (
        <form onSubmit={save} className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <label htmlFor={inputId} className="text-xs font-medium">
              Scenario name
            </label>
            <input
              id={inputId}
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
              className="w-64 rounded-lg border border-border-button-default bg-surface px-2 py-1 text-sm"
              autoFocus
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-primary px-3 py-1 font-medium text-white hover:bg-primary-dark"
          >
            Save
          </button>
          <button type="button" onClick={() => setOpen(false)} className={link}>
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={start}
          className="rounded-lg border border-border-button-default bg-background-primary-default text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover px-3 py-1 font-medium disabled:opacity-50"
        >
          Save this scenario
        </button>
      )}
      {loan ? (
        <a
          href="/tracker/"
          onClick={(e) => {
            e.preventDefault();
            window.location.href = `/tracker/${window.location.search}`;
          }}
          className={link}
        >
          Track payments on this loan
        </a>
      ) : null}
      <Link href="/scenarios/" className={link}>
        Saved scenarios
      </Link>
    </div>
  );
}
