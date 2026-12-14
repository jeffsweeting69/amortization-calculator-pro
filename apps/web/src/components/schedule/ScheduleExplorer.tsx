'use client';

import type { LoanResult, ScheduleRow } from '@acp/engine';
import { Fragment, useId, useMemo, useRef, useState } from 'react';
import { inputClass } from '@/components/calculator/Field';
import { EVENT_TEXT } from '@acp/engine';
import { formatDate, formatMoney } from '@/lib/format';
import { matchesSearch, sortRows, summarize, type SortKey } from '@/lib/schedule';

interface Column {
  key: SortKey | 'events';
  label: string;
}

const COLUMNS: Column[] = [
  { key: 'number', label: 'No.' },
  { key: 'date', label: 'Date' },
  { key: 'beginningBalance', label: 'Beginning balance' },
  { key: 'scheduledPayment', label: 'Scheduled payment' },
  { key: 'additionalPayment', label: 'Extra' },
  { key: 'totalPayment', label: 'Total payment' },
  { key: 'interest', label: 'Interest' },
  { key: 'principal', label: 'Principal' },
  { key: 'fees', label: 'Fees' },
  { key: 'endingBalance', label: 'Ending balance' },
  { key: 'cumulativeInterest', label: 'Cumulative interest' },
  { key: 'cumulativePrincipal', label: 'Cumulative principal' },
];

/** Columns that only appear when the loan uses them: a changing rate, unpaid interest, events. */
function columnsFor(rows: ScheduleRow[]): Column[] {
  const cols = [...COLUMNS];
  const at = (key: SortKey) => cols.findIndex((c) => c.key === key);
  if (new Set(rows.map((r) => r.ratePercent)).size > 1)
    cols.splice(at('beginningBalance'), 0, { key: 'ratePercent', label: 'Rate' });
  if (rows.some((r) => Number(r.unpaidInterest) > 0))
    cols.splice(at('endingBalance') + 1, 0, { key: 'unpaidInterest', label: 'Unpaid interest' });
  if (rows.some((r) => r.events.length > 0)) cols.push({ key: 'events', label: 'Notes' });
  return cols;
}

export function eventNotes(r: ScheduleRow): string {
  return r.events.map((e) => EVENT_TEXT[e]).join('; ');
}

type View = 'payments' | 'year' | 'month';

function rowLabel(r: ScheduleRow): string {
  if (r.kind === 'deferral') return 'Pause';
  return r.paymentNumber === null ? 'Extra' : String(r.paymentNumber);
}

function rowClass(r: ScheduleRow): string {
  if (r.isFinal) return 'bg-secondary/15 font-medium';
  if (r.kind === 'deferral') return 'bg-background italic';
  if (r.kind === 'extra' || Number(r.additionalPayment) > 0) return 'bg-warning/25';
  return '';
}

const cell = 'px-2 py-1.5';
const card = 'rounded-3xl border border-border-button-default bg-background-primary-default p-5';

/**
 * The full amortization schedule. Every row is rendered (nothing is truncated); years can be
 * collapsed, and the table can be filtered, searched, sorted, or summarized by year or month.
 */
export function ScheduleExplorer({
  result,
  defaultOpen = false,
}: {
  result: LoanResult;
  defaultOpen?: boolean;
}) {
  const rows = result.schedule;
  const [view, setView] = useState<View>('payments');
  const [year, setYear] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({
    key: 'number',
    dir: 'asc',
  });
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const yearId = useId();
  const searchId = useId();

  const years = useMemo(() => [...new Set(rows.map((r) => r.date.slice(0, 4)))], [rows]);
  const columns = useMemo(() => columnsFor(rows), [rows]);
  const visible = useMemo(() => {
    const filtered = rows.filter(
      (r) => (year === 'all' || r.date.startsWith(year)) && matchesSearch(r, query),
    );
    return sort.key === 'number' && sort.dir === 'asc'
      ? filtered
      : sortRows(filtered, sort.key, sort.dir);
  }, [rows, year, query, sort]);
  // Group by year only in schedule order; a custom sort shows one flat list.
  const grouped = sort.key === 'number' && sort.dir === 'asc';
  const summaries = useMemo(
    () =>
      view === 'payments'
        ? []
        : summarize(year === 'all' ? rows : rows.filter((r) => r.date.startsWith(year)), view),
    [rows, view, year],
  );
  const hasExtras = rows.some((r) => Number(r.additionalPayment) > 0);

  const toggleSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' },
    );
  const toggleYear = (y: string) =>
    setCollapsed((c) => {
      const next = new Set(c);
      if (next.has(y)) next.delete(y);
      else next.add(y);
      return next;
    });

  const printSchedule = () => {
    setCollapsed(new Set());
    setYear('all');
    setQuery('');
    setView('payments');
    setSort({ key: 'number', dir: 'asc' });
    if (detailsRef.current) detailsRef.current.open = true;
    // Print only the schedule, then restore the page.
    const root = document.documentElement;
    root.classList.add('print-schedule');
    window.addEventListener('afterprint', () => root.classList.remove('print-schedule'), {
      once: true,
    });
    // Let React render every row before the print dialog opens.
    window.setTimeout(() => window.print(), 50);
  };

  const scheduledCount = result.summary.numberOfPayments;
  const extraRows = rows.length - scheduledCount;

  return (
    <section className={`${card} schedule-print`} aria-labelledby="schedule-heading">
      <details ref={detailsRef} open={defaultOpen} className="group">
        <summary className="cursor-pointer text-title-3-semibold text-text-primary" id="schedule-heading">
          Amortization schedule ({scheduledCount} payments
          {extraRows > 0
            ? `, ${extraRows} separate extra payment${extraRows === 1 ? '' : 's'}`
            : ''}
          )
        </summary>

        <div className="no-print mt-4 flex flex-wrap items-end gap-3">
          <div
            role="group"
            aria-label="Schedule view"
            className="flex overflow-hidden rounded-lg border border-border-button-default text-sm"
          >
            {(
              [
                ['payments', 'Every payment'],
                ['year', 'By year'],
                ['month', 'By month'],
              ] as [View, string][]
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`px-3 py-1.5 ${view === v ? 'bg-primary text-white' : 'bg-surface text-ink hover:bg-primary/5'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1 text-sm">
            <label htmlFor={yearId} className="font-medium">
              Year
            </label>
            <select
              id={yearId}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className={inputClass(false)}
            >
              <option value="all">All years</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          {view === 'payments' ? (
            <div className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
              <label htmlFor={searchId} className="font-medium">
                Find a payment
              </label>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Number, date or amount"
                className={inputClass(false)}
              />
            </div>
          ) : null}
          <div className="flex gap-2">
            {view === 'payments' && grouped ? (
              <>
                <button
                  type="button"
                  onClick={() => setCollapsed(new Set())}
                  className="rounded-lg border border-border-button-default bg-background-primary-default text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover px-3 py-1.5 text-sm"
                >
                  Expand all
                </button>
                <button
                  type="button"
                  onClick={() => setCollapsed(new Set(years))}
                  className="rounded-lg border border-border-button-default bg-background-primary-default text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover px-3 py-1.5 text-sm"
                >
                  Collapse all
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={printSchedule}
              className="rounded-lg border border-border-button-default bg-background-primary-default text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover px-3 py-1.5 text-sm"
            >
              Print schedule
            </button>
          </div>
        </div>

        <p className="mt-3 text-xs text-muted" aria-live="polite">
          {view === 'payments'
            ? `Showing ${visible.length} of ${rows.length} rows.`
            : `${summaries.length} ${view === 'year' ? 'years' : 'months'}.`}{' '}
          {hasExtras ? 'Rows with extra payments are shaded yellow. ' : ''}The final payment is
          shaded green.
        </p>

        <div className="mt-2 max-h-[36rem] overflow-auto rounded-2xl border border-border-button-default print:max-h-none print:overflow-visible">
          {view === 'payments' ? (
            <table
              className="w-full min-w-[60rem] border-collapse text-right text-xs"
              data-testid="schedule-table"
            >
              <caption className="sr-only">Amortization schedule, one row per payment</caption>
              <thead className="sticky top-0 z-10 bg-background text-muted">
                <tr>
                  {columns.map((c) => (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={
                        sort.key === c.key
                          ? sort.dir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className="px-2 py-2 font-medium"
                    >
                      {c.key === 'events' ? (
                        c.label
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleSort(c.key as SortKey)}
                          className="inline-flex items-center gap-1 hover:text-ink"
                        >
                          {c.label}
                          <span aria-hidden="true" className="w-2">
                            {sort.key === c.key ? (sort.dir === 'asc' ? '▲' : '▼') : ''}
                          </span>
                        </button>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="num">
                {grouped
                  ? years
                      .filter((y) => visible.some((r) => r.date.startsWith(y)))
                      .map((y) => {
                        const inYear = visible.filter((r) => r.date.startsWith(y));
                        const open = !collapsed.has(y);
                        return (
                          <Fragment key={y}>
                            <tr className="border-t border-border-button-default bg-background">
                              <th
                                colSpan={columns.length}
                                scope="rowgroup"
                                className="px-2 py-1.5 text-left"
                              >
                                <button
                                  type="button"
                                  aria-expanded={open}
                                  onClick={() => toggleYear(y)}
                                  className="no-print inline-flex items-center gap-2 font-semibold text-ink"
                                >
                                  <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                                  {y}
                                  <span className="font-normal text-muted">
                                    ({inYear.length} row{inYear.length === 1 ? '' : 's'})
                                  </span>
                                </button>
                                <span className="hidden font-semibold print:inline">{y}</span>
                              </th>
                            </tr>
                            {open
                              ? inYear.map((r) => <Row key={r.number} r={r} columns={columns} />)
                              : null}
                          </Fragment>
                        );
                      })
                  : visible.map((r) => <Row key={r.number} r={r} columns={columns} />)}
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="px-2 py-6 text-center text-muted">
                      No payments match.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          ) : (
            <table
              className="w-full min-w-[48rem] border-collapse text-right text-xs"
              data-testid="summary-table"
            >
              <caption className="sr-only">Schedule totals by {view}</caption>
              <thead className="sticky top-0 bg-background text-muted">
                <tr>
                  {[
                    view === 'year' ? 'Year' : 'Month',
                    'Payments',
                    'Total paid',
                    'Extra',
                    'Interest',
                    'Principal',
                    'Fees',
                    'Ending balance',
                    'Cumulative interest',
                  ].map((h) => (
                    <th key={h} scope="col" className="px-2 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="num">
                {summaries.map((s) => (
                  <tr
                    key={s.period}
                    className={`border-t border-border-button-default ${Number(s.additional) > 0 ? 'bg-warning/25' : ''}`}
                  >
                    <th scope="row" className={`${cell} num font-medium`}>
                      {s.period}
                    </th>
                    <td className={cell}>{s.payments}</td>
                    <td className={cell}>{formatMoney(s.totalPaid)}</td>
                    <td className={cell}>{formatMoney(s.additional)}</td>
                    <td className={cell}>{formatMoney(s.interest)}</td>
                    <td className={cell}>{formatMoney(s.principal)}</td>
                    <td className={cell}>{formatMoney(s.fees)}</td>
                    <td className={cell}>{formatMoney(s.endingBalance)}</td>
                    <td className={cell}>{formatMoney(s.cumulativeInterest)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </details>
    </section>
  );
}

function Row({ r, columns }: { r: ScheduleRow; columns: Column[] }) {
  return (
    <tr className={`border-t border-border-button-default ${rowClass(r)}`}>
      {columns.map((c) => {
        switch (c.key) {
          case 'number':
            return (
              <th key={c.key} scope="row" className={`${cell} num font-normal`}>
                {rowLabel(r)}
                {r.isFinal ? <span className="sr-only"> (final payment)</span> : null}
              </th>
            );
          case 'date':
            return (
              <td key={c.key} className={`${cell} whitespace-nowrap`}>
                <time dateTime={r.date} title={formatDate(r.date)}>
                  {r.date}
                </time>
              </td>
            );
          case 'ratePercent':
            return (
              <td key={c.key} className={cell}>
                {Number(r.ratePercent).toFixed(3)}%
              </td>
            );
          case 'events':
            return (
              <td key={c.key} className={`${cell} min-w-48 text-left font-sans`}>
                {eventNotes(r)}
              </td>
            );
          default:
            return (
              <td key={c.key} className={cell}>
                {formatMoney(r[c.key])}
              </td>
            );
        }
      })}
    </tr>
  );
}
