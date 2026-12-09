'use client';

import { calculateLoan, trackPayments, type TrackerAnalysis } from '@acp/engine';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DateInput, Section, Text } from '@/components/advanced/Editors';
import { Stat } from '@/components/calculator/Results';
import { localToday } from '@/components/calculator/useLoanWorkspace';
import {
  DEFAULT_FORM,
  formToSearch,
  searchToForm,
  toEngineInput,
  todayDefaults,
  type FormState,
} from '@/lib/form';
import { formatDate, formatMoney } from '@/lib/format';
import {
  deleteItem,
  listTrackers,
  newId,
  putTracker,
  type SavedTracker,
  type TrackedPayment,
} from '@/lib/storage';

const card = 'rounded-xl border border-border bg-surface p-5 shadow-xs';
const button =
  'rounded-md border border-primary px-3 py-1 text-sm font-medium text-primary hover:bg-primary/5 disabled:opacity-50';
const link = 'text-sm font-medium text-primary underline-offset-2 hover:underline';
const danger = 'text-sm font-medium text-error-ink underline-offset-2 hover:underline';
const cell = 'px-2 py-1.5';
const input = 'w-full min-w-0 rounded border border-border bg-surface px-1.5 py-1 text-sm';

const COLORS = { projected: '#257de0', estimated: '#f47230', confirmed: '#00b894' };

function loanForm(t: SavedTracker): FormState {
  return searchToForm(t.loanQuery) ?? { ...DEFAULT_FORM, downPayment: '0' };
}

function newTracker(query: string | null): SavedTracker {
  const now = new Date().toISOString();
  const form = (query && searchToForm(query)) || {
    ...DEFAULT_FORM,
    loanAmount: '320000',
    downPayment: '0',
    ...todayDefaults(localToday()),
  };
  return {
    id: newId(),
    name: form.name || 'My loan',
    loanQuery: formToSearch(form),
    payments: [],
    createdAt: now,
    updatedAt: now,
  };
}

type Status = 'loading' | 'unavailable' | 'ready';

export function PaymentTracker() {
  const [status, setStatus] = useState<Status>('loading');
  const [trackers, setTrackers] = useState<SavedTracker[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [saved, setSaved] = useState<'saved' | 'saving' | 'error'>('saved');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const select = useCallback((id: string | null) => {
    setActiveId(id);
    const url = id ? `/tracker/?t=${encodeURIComponent(id)}` : '/tracker/';
    window.history.replaceState(null, '', url);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        let list = await listTrackers();
        const params = new URLSearchParams(window.location.search);
        let id = params.get('t');
        if (!id && searchToForm(window.location.search)) {
          // Arrived from a calculator with a loan: start tracking it.
          const t = await putTracker(newTracker(window.location.search));
          list = [t, ...list];
          id = t.id;
        }
        setTrackers(list);
        select(list.find((t) => t.id === id)?.id ?? list[0]?.id ?? null);
        setStatus('ready');
      } catch {
        setStatus('unavailable');
      }
    })();
  }, [select]);

  const active = trackers.find((t) => t.id === activeId) ?? null;

  const change = (patch: Partial<SavedTracker>) => {
    if (!active) return;
    const next = { ...active, ...patch, updatedAt: new Date().toISOString() };
    setTrackers((list) => list.map((t) => (t.id === next.id ? next : t)));
    setSaved('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      putTracker(next)
        .then(() => setSaved('saved'))
        .catch(() => setSaved('error'));
    }, 300);
  };

  const create = async () => {
    const t = await putTracker(newTracker(null));
    setTrackers((list) => [t, ...list]);
    select(t.id);
  };

  const remove = async (id: string) => {
    await deleteItem('trackers', id);
    const rest = trackers.filter((t) => t.id !== id);
    setTrackers(rest);
    select(rest[0]?.id ?? null);
  };

  if (status === 'unavailable')
    return (
      <p role="alert" className={`${card} text-error-ink`}>
        This browser is not allowing the site to store data (private windows often block it), so
        payments cannot be tracked here.
      </p>
    );
  if (status === 'loading') return <p className="text-sm text-muted">Loading…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        {trackers.length ? (
          <label className="flex flex-col gap-1 text-sm font-medium">
            Loan being tracked
            <select
              value={activeId ?? ''}
              onChange={(e) => select(e.target.value)}
              className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm font-normal"
            >
              {trackers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button type="button" className={button} onClick={create}>
          Track another loan
        </button>
        {active ? (
          <p className="text-sm text-muted" role="status" data-testid="save-status">
            {saved === 'saved'
              ? 'Saved in this browser'
              : saved === 'saving'
                ? 'Saving…'
                : 'Could not save in this browser'}
          </p>
        ) : null}
      </div>
      {active ? (
        <TrackerWorkspace
          key={active.id}
          tracker={active}
          onChange={change}
          onDelete={() => remove(active.id)}
        />
      ) : (
        <section className={card}>
          <p className="text-sm">
            You are not tracking a loan yet. Start one here, or use “Track payments on this loan” on
            any loan calculator.
          </p>
          <button type="button" className={`${button} mt-3`} onClick={create}>
            Start tracking a loan
          </button>
        </section>
      )}
    </div>
  );
}

function TrackerWorkspace({
  tracker,
  onChange,
  onDelete,
}: {
  tracker: SavedTracker;
  onChange: (patch: Partial<SavedTracker>) => void;
  onDelete: () => void;
}) {
  const form = loanForm(tracker);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const today = localToday();
  const setLoan = (patch: Partial<FormState>) =>
    onChange({ loanQuery: formToSearch({ ...form, ...patch }) });

  const outcome = useMemo(
    () =>
      trackPayments({
        loan: toEngineInput(form, false),
        payments: tracker.payments,
        asOf: today,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracker.loanQuery, tracker.payments, today],
  );
  const loanErrors = useMemo(() => {
    const r = calculateLoan(toEngineInput(form, false));
    return r.ok ? {} : Object.fromEntries(r.errors.map((e) => [e.field, e.message]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracker.loanQuery]);
  const paymentErrors = useMemo(() => {
    const m = new Map<string, string>();
    if (!outcome.ok) for (const e of outcome.errors) m.set(e.field, e.message);
    return m;
  }, [outcome]);

  const setPayment = (i: number, patch: Partial<TrackedPayment>) =>
    onChange({ payments: tracker.payments.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  const projectedRows = outcome.ok ? outcome.analysis.projected.schedule : [];
  const lastDate = tracker.payments.reduce((m, p) => (p.date > m ? p.date : m), '');
  const nextRows = projectedRows.filter((r) => r.kind === 'scheduled' && r.date > lastDate);

  const addNext = () => {
    const r = nextRows[0];
    onChange({
      payments: [
        ...tracker.payments,
        { date: r?.date ?? today, amount: r?.totalPayment ?? '', notes: '' },
      ],
    });
  };
  const fillToToday = () => {
    const due = nextRows.filter((r) => r.date <= today).slice(0, 600);
    onChange({
      payments: [
        ...tracker.payments,
        ...due.map((r) => ({ date: r.date, amount: r.totalPayment, notes: '' })),
      ],
    });
  };

  return (
    <>
      <Section id="tracked-loan" title="The loan">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Text
            label="Name"
            name="tracker-name"
            value={tracker.name}
            onChange={(name) => onChange({ name: name.slice(0, 120) || 'My loan' })}
          />
          <Text
            label="Amount borrowed"
            name="tracker-amount"
            prefix="$"
            value={form.loanAmount}
            onChange={(loanAmount) => setLoan({ loanAmount, downPayment: '0' })}
            error={loanErrors.loanAmount}
          />
          <Text
            label="Interest rate"
            name="tracker-rate"
            suffix="%"
            value={form.rate}
            onChange={(rate) => setLoan({ rate })}
            error={loanErrors.annualRatePercent}
          />
          <Text
            label="Term (years)"
            name="tracker-term"
            numeric
            value={form.termYears}
            onChange={(termYears) => setLoan({ termYears })}
            error={loanErrors.termMonths}
          />
          <DateInput
            label="Loan start date"
            value={form.startDate}
            onChange={(startDate) => setLoan({ startDate })}
            error={loanErrors.startDate}
          />
          <DateInput
            label="First payment date"
            value={form.firstPaymentDate}
            onChange={(firstPaymentDate) => setLoan({ firstPaymentDate })}
            error={loanErrors.firstPaymentDate}
          />
        </div>
        <p className="mt-3 text-xs text-muted">
          The projected schedule uses this loan as written, with no extra payments. Other loan
          settings (interest method, payment frequency, rate changes) come from the calculator you
          started from.
        </p>
      </Section>

      <Section
        id="payments"
        title="Payments you made"
        intro="Enter each payment as your lender recorded it. Leave the split blank to have it estimated. Copy the balance from a statement into “Lender-confirmed balance” to check the estimate against it."
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" className={button} onClick={addNext}>
            Add the next scheduled payment
          </button>
          <button
            type="button"
            className={button}
            onClick={fillToToday}
            disabled={!nextRows.some((r) => r.date <= today)}
          >
            Fill in scheduled payments up to today
          </button>
          <button
            type="button"
            className={button}
            onClick={() =>
              onChange({ payments: [...tracker.payments, { date: today, amount: '', notes: '' }] })
            }
          >
            Add a blank payment
          </button>
        </div>
        {tracker.payments.length ? (
          <div
            className="relative overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Payments you made, scrollable"
          >
            <table
              className="w-full min-w-[64rem] border-collapse text-sm"
              data-testid="payments-editor"
            >
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th scope="col" className={cell}>
                    Date
                  </th>
                  <th scope="col" className={cell}>
                    Amount paid
                  </th>
                  <th scope="col" className={cell}>
                    Principal
                  </th>
                  <th scope="col" className={cell}>
                    Interest
                  </th>
                  <th scope="col" className={cell}>
                    Fees
                  </th>
                  <th scope="col" className={cell}>
                    Additional principal
                  </th>
                  <th scope="col" className={cell}>
                    Lender-confirmed balance
                  </th>
                  <th scope="col" className={cell}>
                    Notes
                  </th>
                  <th scope="col" className={cell}>
                    <span className="sr-only">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {tracker.payments.map((p, i) => {
                  const n = i + 1;
                  const err = (f: string) => paymentErrors.get(`payments.${i}.${f}`);
                  const field = (f: keyof TrackedPayment, label: string, placeholder = '') => (
                    <td className={cell}>
                      <input
                        aria-label={`${label}, payment ${n}`}
                        aria-invalid={err(f) ? true : undefined}
                        inputMode="decimal"
                        value={(p[f] as string | undefined) ?? ''}
                        placeholder={placeholder}
                        maxLength={40}
                        onChange={(e) => setPayment(i, { [f]: e.target.value })}
                        className={`${input} ${err(f) ? 'border-error' : ''}`}
                      />
                      {err(f) ? <p className="mt-0.5 text-xs text-error-ink">{err(f)}</p> : null}
                    </td>
                  );
                  return (
                    <tr key={i} className="border-t border-border align-top">
                      <td className={cell}>
                        <input
                          type="date"
                          aria-label={`Date, payment ${n}`}
                          aria-invalid={err('date') ? true : undefined}
                          value={p.date}
                          onChange={(e) => setPayment(i, { date: e.target.value })}
                          className={`${input} ${err('date') ? 'border-error' : ''}`}
                        />
                        {err('date') ? (
                          <p className="mt-0.5 text-xs text-error-ink">{err('date')}</p>
                        ) : null}
                      </td>
                      {field('amount', 'Amount paid')}
                      {field('principal', 'Principal', 'Estimated')}
                      {field('interest', 'Interest', 'Estimated')}
                      {field('fees', 'Fees', '0')}
                      {field('extraPrincipal', 'Additional principal', '0')}
                      {field('confirmedBalance', 'Lender-confirmed balance')}
                      <td className={cell}>
                        <input
                          aria-label={`Notes, payment ${n}`}
                          value={p.notes}
                          maxLength={500}
                          onChange={(e) => setPayment(i, { notes: e.target.value })}
                          className={input}
                        />
                      </td>
                      <td className={cell}>
                        <button
                          type="button"
                          className={danger}
                          onClick={() =>
                            onChange({ payments: tracker.payments.filter((_, j) => j !== i) })
                          }
                        >
                          Remove<span className="sr-only"> payment {n}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">No payments entered yet.</p>
        )}
      </Section>

      {outcome.ok ? <TrackerResults a={outcome.analysis} /> : null}

      <div>
        {confirmDelete ? (
          <p className="flex flex-wrap items-center gap-3 text-sm">
            <span>
              Delete this tracker and its {tracker.payments.length} payment(s)? This cannot be
              undone.
            </span>
            <button type="button" className={danger} onClick={onDelete}>
              Yes, delete it
            </button>
            <button type="button" className={link} onClick={() => setConfirmDelete(false)}>
              Keep it
            </button>
          </p>
        ) : (
          <button type="button" className={danger} onClick={() => setConfirmDelete(true)}>
            Delete this tracker
          </button>
        )}
      </div>
    </>
  );
}

function TrackerResults({ a }: { a: TrackerAnalysis }) {
  const s = a.summary;
  const diff = Number(s.differenceFromProjected);
  const chart = a.rows.map((r) => ({
    date: r.date,
    projected: Number(r.projectedBalance),
    estimated: Number(r.estimatedBalance),
    confirmed: r.confirmedBalance === null ? null : Number(r.confirmedBalance),
  }));
  const anyEstimated = a.rows.some((r) => r.split === 'estimated');

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card} aria-labelledby="estimate-heading" data-testid="estimate-panel">
          <h2 id="estimate-heading" className="text-base font-semibold">
            Estimated balance{' '}
            <span className="ml-1 rounded bg-background px-1.5 py-0.5 text-xs font-medium text-muted">
              Modeled
            </span>
          </h2>
          <p className="mt-1 text-sm text-muted">
            Calculated from the payments you entered. It is an estimate, not your lender’s figure.
          </p>
          <p className="mt-3 font-mono text-3xl font-semibold" data-testid="estimated-balance">
            {formatMoney(s.estimatedBalance)}
          </p>
          <p className="mt-1 text-sm" data-testid="projected-difference">
            {s.lastPaymentDate
              ? diff === 0
                ? 'Exactly on the projected schedule.'
                : `${formatMoney(Math.abs(diff).toFixed(2))} ${diff < 0 ? 'ahead of' : 'behind'} the projected ${formatMoney(s.projectedBalance)} for ${formatDate(s.lastPaymentDate)}.`
              : 'Enter a payment to compare with the projected schedule.'}
          </p>
        </section>
        <section className={card} aria-labelledby="confirmed-heading" data-testid="confirmed-panel">
          <h2 id="confirmed-heading" className="text-base font-semibold">
            Lender-confirmed balance{' '}
            <span className="ml-1 rounded bg-success/15 px-1.5 py-0.5 text-xs font-medium text-success-ink">
              From your statement
            </span>
          </h2>
          {s.latestConfirmed ? (
            <>
              <p className="mt-1 text-sm text-muted">
                As entered from your lender, for {formatDate(s.latestConfirmed.date)}. Never changed
                by our estimate.
              </p>
              <p className="mt-3 font-mono text-3xl font-semibold" data-testid="confirmed-balance">
                {formatMoney(s.latestConfirmed.balance)}
              </p>
              <p className="mt-1 text-sm">
                {(() => {
                  const gap =
                    Number(s.latestConfirmed.balance) - Number(s.latestConfirmed.estimatedThen);
                  return gap === 0
                    ? 'Matches our estimate for that date.'
                    : `${formatMoney(Math.abs(gap).toFixed(2))} ${gap > 0 ? 'more' : 'less'} than our estimate of ${formatMoney(s.latestConfirmed.estimatedThen)} for that date. Your lender’s figure is the official one.`;
                })()}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted" data-testid="no-confirmed">
              None entered yet. Copy the principal balance from your latest statement into that
              payment’s “Lender-confirmed balance”.
            </p>
          )}
        </section>
      </div>

      <section className={card} aria-labelledby="progress-heading">
        <h2 id="progress-heading" className="text-base font-semibold">
          Progress
        </h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="tracker-stats">
          <Stat
            label="Payments completed"
            value={`${s.paymentsCompleted}`}
            note={`${s.paymentsDueByAsOf} were due by today`}
          />
          <Stat
            label="Payments remaining"
            value={`${s.paymentsRemaining}`}
            note={
              s.estimatedPayoffDate
                ? `Estimated payoff ${formatDate(s.estimatedPayoffDate)}`
                : undefined
            }
          />
          <Stat label="Principal paid down" value={formatMoney(s.actualPrincipalReduction)} />
          <Stat
            label="Interest paid"
            value={formatMoney(s.actualInterestPaid)}
            note={
              Number(s.estimatedInterestPortion) > 0
                ? `${formatMoney(s.estimatedInterestPortion)} of it estimated; projected ${formatMoney(s.projectedInterestToDate)}`
                : `Projected ${formatMoney(s.projectedInterestToDate)}`
            }
          />
        </dl>
        <ul className="mt-3 list-disc pl-5 text-xs text-muted">
          {a.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>

      {a.rows.length ? (
        <figure className={card} aria-labelledby="balance-chart-title" data-testid="tracker-chart">
          <figcaption>
            <h3 id="balance-chart-title" className="text-base font-semibold">
              Balance: projected, estimated and confirmed
            </h3>
            <p className="mt-0.5 text-sm text-muted">
              After each payment you entered. The table below has the same figures.
            </p>
          </figcaption>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
                <CartesianGrid stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#e5e7eb"
                  tick={{ fill: '#6b7280', fontSize: 12 }}
                  tickLine={false}
                  minTickGap={32}
                  tickFormatter={(v: string) => formatDate(v)}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tickFormatter={(v: number) => `$${Math.round(v).toLocaleString('en-US')}`}
                  width={84}
                  stroke="#e5e7eb"
                  tick={{ fill: '#6b7280', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  formatter={(v) => formatMoney(Number(v).toFixed(2))}
                  labelFormatter={(v) => formatDate(String(v))}
                />
                <Legend />
                <Line
                  name="Projected"
                  dataKey="projected"
                  stroke={COLORS.projected}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  name="Estimated"
                  dataKey="estimated"
                  stroke={COLORS.estimated}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  name="Lender-confirmed"
                  dataKey="confirmed"
                  stroke={COLORS.confirmed}
                  strokeWidth={0}
                  dot={{ r: 5, fill: COLORS.confirmed, stroke: '#fff', strokeWidth: 2 }}
                  legendType="circle"
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </figure>
      ) : null}

      {a.rows.length ? (
        <section className={card} aria-labelledby="actual-heading">
          <h2 id="actual-heading" className="text-base font-semibold">
            Actual against projected
          </h2>
          {anyEstimated ? (
            <p className="mt-1 text-sm text-muted">
              Splits marked “est.” were estimated with the loan’s interest method.
            </p>
          ) : null}
          <div
            className="relative mt-3 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Actual against projected, scrollable"
          >
            <table
              className="w-full min-w-[56rem] border-collapse text-right text-sm"
              data-testid="tracker-table"
            >
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className={`${cell} text-left`}>
                    Date
                  </th>
                  <th scope="col" className={cell}>
                    Paid
                  </th>
                  <th scope="col" className={cell}>
                    Interest
                  </th>
                  <th scope="col" className={cell}>
                    Principal
                  </th>
                  <th scope="col" className={cell}>
                    Additional
                  </th>
                  <th scope="col" className={cell}>
                    Estimated balance
                  </th>
                  <th scope="col" className={cell}>
                    Projected balance
                  </th>
                  <th scope="col" className={cell}>
                    Difference
                  </th>
                  <th scope="col" className={cell}>
                    Lender-confirmed
                  </th>
                  <th scope="col" className={`${cell} text-left`}>
                    Notes
                  </th>
                </tr>
              </thead>
              <tbody>
                {a.rows.map((r) => (
                  <tr key={`${r.index}-${r.date}`} className="border-t border-border align-top">
                    <td className={`${cell} text-left`}>{formatDate(r.date)}</td>
                    <td className={`${cell} num`}>{formatMoney(r.amount)}</td>
                    <td className={`${cell} num`}>
                      {formatMoney(r.interest)}
                      {r.split === 'estimated' ? (
                        <span className="ml-1 text-xs text-muted">est.</span>
                      ) : null}
                    </td>
                    <td className={`${cell} num`}>{formatMoney(r.principal)}</td>
                    <td className={`${cell} num`}>{formatMoney(r.extraPrincipal)}</td>
                    <td className={`${cell} num`}>{formatMoney(r.estimatedBalance)}</td>
                    <td className={`${cell} num`}>{formatMoney(r.projectedBalance)}</td>
                    <td className={`${cell} num`}>{formatMoney(r.differenceFromProjected)}</td>
                    <td className={`${cell} num`}>
                      {r.confirmedBalance ? formatMoney(r.confirmedBalance) : '—'}
                    </td>
                    <td className={`${cell} text-left text-xs`}>
                      {r.notes}
                      {r.warnings.map((w) => (
                        <span key={w} className="block text-warning-ink">
                          {w}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
