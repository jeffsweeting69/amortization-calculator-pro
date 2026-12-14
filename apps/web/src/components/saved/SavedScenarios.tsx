'use client';

import { calculateLoan, compareLoans, type LoanResult } from '@acp/engine';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { searchToForm, toEngineInput } from '@/lib/form';
import { formatDate, formatMoney, formatPercent } from '@/lib/format';
import { isLoanWorkspace } from '@/lib/pages';
import {
  clearAll,
  deleteItem,
  downloadJson,
  exportBackup,
  importBackup,
  listScenarios,
  listTrackers,
  newId,
  putScenario,
  type SavedScenario,
} from '@/lib/storage';

const card = 'rounded-3xl border border-border-button-default bg-background-primary-default p-5';
const button =
  'rounded-lg border border-border-button-default bg-background-primary-default text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover px-3 py-1 text-body-medium disabled:opacity-50';
const link = 'text-sm font-medium text-primary underline-offset-2 hover:underline';
const danger = 'text-sm font-medium text-error-ink underline-offset-2 hover:underline';
const cell = 'px-2 py-1.5';

type Loaded =
  { state: 'loading' } | { state: 'ready'; items: SavedScenario[] } | { state: 'unavailable' };

export function resultFor(s: SavedScenario): LoanResult | null {
  if (!isLoanWorkspace(s.path)) return null;
  const form = searchToForm(s.query);
  if (!form) return null;
  const r = calculateLoan(toEngineInput(form));
  return r.ok ? r.result : null;
}

export function SavedScenarios() {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [trackerCount, setTrackerCount] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(
    () =>
      Promise.all([listScenarios(), listTrackers()])
        .then(([items, trackers]) => {
          setLoaded({ state: 'ready', items });
          setTrackerCount(trackers.length);
          setSelected((sel) => sel.filter((id) => items.some((i) => i.id === id)));
        })
        .catch(() => setLoaded({ state: 'unavailable' })),
    [],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const items = useMemo(() => (loaded.state === 'ready' ? loaded.items : []), [loaded]);
  const compared = useMemo(
    () =>
      selected
        .map((id) => items.find((i) => i.id === id))
        .filter((s): s is SavedScenario => Boolean(s))
        .map((s) => ({ s, r: resultFor(s) }))
        .filter((x): x is { s: SavedScenario; r: LoanResult } => x.r !== null),
    [selected, items],
  );
  const metrics = useMemo(
    () => (compared.length >= 2 ? compareLoans(compared.map((c) => c.r)) : null),
    [compared],
  );

  const update = async (s: SavedScenario, patch: Partial<SavedScenario>) => {
    await putScenario({ ...s, ...patch, updatedAt: new Date().toISOString() });
    await refresh();
  };

  const duplicate = async (s: SavedScenario) => {
    const now = new Date().toISOString();
    await putScenario({
      ...s,
      id: newId(),
      name: `${s.name} (copy)`.slice(0, 120),
      createdAt: now,
      updatedAt: now,
    });
    await refresh();
  };

  const remove = async (s: SavedScenario) => {
    await deleteItem('scenarios', s.id);
    setMessage({ kind: 'ok', text: `Deleted “${s.name}”.` });
    await refresh();
  };

  const backup = async () => {
    const data = await exportBackup();
    downloadJson(data, `amortization-calculator-backup-${data.exportedAt.slice(0, 10)}.json`);
    setMessage({
      kind: 'ok',
      text: 'Backup file downloaded. It holds your saved scenarios and payment trackers.',
    });
  };

  const restore = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5_000_000)
      return setMessage({ kind: 'error', text: 'That file is too large to be a backup.' });
    const r = await importBackup(await file.text());
    if (fileRef.current) fileRef.current.value = '';
    setMessage(
      r.ok
        ? {
            kind: 'ok',
            text: `Imported ${r.scenarios} scenario(s) and ${r.trackers} payment tracker(s). Items you already had were kept unless the file’s copy was newer.`,
          }
        : { kind: 'error', text: r.message },
    );
    await refresh();
  };

  if (loaded.state === 'unavailable')
    return (
      <p role="alert" className={`${card} text-error-ink`}>
        This browser is not allowing the site to store data (private windows often block it), so
        scenarios cannot be saved here. Every calculator still works, and its address can be
        bookmarked to keep a calculation.
      </p>
    );

  return (
    <div className="flex flex-col gap-6">
      {message ? (
        <p
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={
            message.kind === 'error' ? 'text-sm text-error-ink' : 'text-sm text-success-ink'
          }
        >
          {message.text}
        </p>
      ) : null}

      <section className={card} aria-labelledby="saved-heading">
        <h2 id="saved-heading" className="text-title-3-semibold text-text-primary">
          Your scenarios
        </h2>
        {loaded.state === 'loading' ? (
          <p className="mt-2 text-sm text-muted">Loading…</p>
        ) : items.length === 0 ? (
          <p className="mt-2 text-sm text-muted" data-testid="no-scenarios">
            Nothing saved yet. Use “Save this scenario” at the top of any calculator.
          </p>
        ) : (
          <ul
            className="mt-3 flex flex-col divide-y divide-border"
            aria-label="Saved scenarios"
            data-testid="scenario-list"
          >
            {items.map((s) => (
              <ScenarioItem
                key={s.id}
                s={s}
                selected={selected.includes(s.id)}
                onSelect={(on) =>
                  setSelected((sel) =>
                    on ? [...sel, s.id].slice(-4) : sel.filter((x) => x !== s.id),
                  )
                }
                onEdit={(patch) => update(s, patch)}
                onDuplicate={() => duplicate(s)}
                onDelete={() => remove(s)}
              />
            ))}
          </ul>
        )}
      </section>

      {items.length ? (
        <section className={card} aria-labelledby="cmp-heading">
          <h2 id="cmp-heading" className="text-title-3-semibold text-text-primary">
            Compare saved loans
          </h2>
          <p className="mt-1 text-sm text-muted">
            Tick two to four saved loans above. Each is recalculated with the same engine as its
            calculator, so the figures match what that page shows.
          </p>
          {metrics ? (
            <div
              className="relative mt-3 overflow-x-auto"
              tabIndex={0}
              role="region"
              aria-label="Saved loans compared, scrollable"
            >
              <table
                className="w-full min-w-[36rem] border-collapse text-right text-sm"
                data-testid="saved-compare"
              >
                <thead>
                  <tr>
                    <td />
                    {compared.map((c) => (
                      <th key={c.s.id} scope="col" className={`${cell} align-bottom font-semibold`}>
                        {c.s.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ['Payment', (i) => formatMoney(metrics[i]!.payment)],
                      ['Total interest', (i) => formatMoney(metrics[i]!.totalInterest)],
                      ['Total loan cost', (i) => formatMoney(metrics[i]!.totalLoanCost)],
                      ['Five-year borrowing cost', (i) => formatMoney(metrics[i]!.fiveYearCost)],
                      ['APR', (i) => formatPercent(metrics[i]!.aprPercent)],
                      ['Paid off', (i) => formatDate(metrics[i]!.payoffDate)],
                    ] as [string, (i: number) => string][]
                  ).map(([label, value]) => (
                    <tr key={label} className="border-t border-border-button-default">
                      <th scope="row" className={`${cell} text-left font-normal text-muted`}>
                        {label}
                      </th>
                      {compared.map((c, i) => (
                        <td key={c.s.id} className={`${cell} num`}>
                          {value(i)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">
              {selected.length < 2
                ? 'Select at least two loans to compare.'
                : 'Some selected scenarios cannot be compared (only single-loan calculators can).'}
            </p>
          )}
        </section>
      ) : null}

      <section className={card} aria-labelledby="backup-heading">
        <h2 id="backup-heading" className="text-title-3-semibold text-text-primary">
          Backup and restore
        </h2>
        <p className="mt-1 text-sm text-muted">
          Saved scenarios and payment trackers live only in this browser on this device. Clearing
          your browser’s site data removes them. A backup file keeps a copy you control, and moves
          your data to another browser or device. Nothing is uploaded.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={button}
            onClick={backup}
            disabled={loaded.state !== 'ready'}
          >
            Download a backup file
          </button>
          <label className={`${button} cursor-pointer`}>
            Import a backup file
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => void restore(e.target.files?.[0])}
            />
          </label>
          <span className="text-sm text-muted">
            {items.length} scenario(s), {trackerCount} payment tracker(s) stored.
          </span>
        </div>
        <div className="mt-4">
          {confirmClear ? (
            <p className="flex flex-wrap items-center gap-3 text-sm">
              <span>
                Delete every saved scenario and payment tracker in this browser? This cannot be
                undone.
              </span>
              <button
                type="button"
                className={danger}
                onClick={async () => {
                  await clearAll();
                  setConfirmClear(false);
                  setMessage({
                    kind: 'ok',
                    text: 'Everything stored in this browser was deleted.',
                  });
                  await refresh();
                }}
              >
                Yes, delete everything
              </button>
              <button type="button" className={link} onClick={() => setConfirmClear(false)}>
                Keep it
              </button>
            </p>
          ) : (
            <button type="button" className={danger} onClick={() => setConfirmClear(true)}>
              Delete everything stored in this browser
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function ScenarioItem({
  s,
  selected,
  onSelect,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  s: SavedScenario;
  selected: boolean;
  onSelect: (on: boolean) => void;
  onEdit: (patch: Pick<SavedScenario, 'name' | 'notes'>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(s.name);
  const [notes, setNotes] = useState(s.notes);
  const [confirm, setConfirm] = useState(false);
  const comparable = isLoanWorkspace(s.path);
  const result = useMemo(() => (comparable ? resultFor(s) : null), [comparable, s]);
  const href = `${s.path}${s.query ? `?${s.query}` : ''}`;

  return (
    <li className="flex flex-col gap-2 py-3" aria-label={s.name}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {comparable ? (
            <input
              type="checkbox"
              className="mt-1 h-4 w-4"
              checked={selected}
              onChange={(e) => onSelect(e.target.checked)}
              aria-label={`Compare ${s.name}`}
            />
          ) : (
            <span className="w-4" aria-hidden />
          )}
          <div>
            {editing ? (
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  onEdit({ name: name.trim() || s.name, notes });
                  setEditing(false);
                }}
              >
                <label className="flex flex-col gap-1 text-xs font-medium">
                  Name
                  <input
                    value={name}
                    maxLength={120}
                    onChange={(e) => setName(e.target.value)}
                    className="w-64 rounded-lg border border-border-button-default px-2 py-1 text-sm font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium">
                  Notes
                  <input
                    value={notes}
                    maxLength={1000}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-64 rounded-lg border border-border-button-default px-2 py-1 text-sm font-normal"
                  />
                </label>
                <button type="submit" className={button}>
                  Save
                </button>
              </form>
            ) : (
              <>
                <Link
                  href={href}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  {s.name}
                </Link>
                <p className="text-xs text-muted">
                  {s.page || s.path} · saved {formatDate(s.updatedAt.slice(0, 10))}
                  {result ? ` · ${formatMoney(result.summary.initialPayment)} a payment` : ''}
                </p>
                {s.notes ? <p className="mt-1 text-sm">{s.notes}</p> : null}
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!editing ? (
            <button type="button" className={link} onClick={() => setEditing(true)}>
              Rename
            </button>
          ) : null}
          <button type="button" className={link} onClick={onDuplicate}>
            Duplicate
          </button>
          {confirm ? (
            <>
              <button type="button" className={danger} onClick={onDelete}>
                Confirm delete
              </button>
              <button type="button" className={link} onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className={danger} onClick={() => setConfirm(true)}>
              Delete
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
