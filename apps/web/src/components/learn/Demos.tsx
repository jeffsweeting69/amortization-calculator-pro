'use client';

import { calculateLoan, type LoanResult } from '@acp/engine';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Text } from '@/components/advanced/Editors';
import { DEFAULT_FORM, toEngineInput, type FormState } from '@/lib/form';
import { formatDate, formatMoney, formatPercent } from '@/lib/format';

const card = 'rounded-xl border border-border bg-surface p-5 shadow-xs';
const button =
  'rounded-md border border-primary px-3 py-1 text-sm font-medium text-primary hover:bg-primary/5 disabled:opacity-50';
const cell = 'px-2 py-1.5';
const C = { principal: '#257de0', interest: '#f47230' };

export type DemoKey =
  | 'walk'
  | 'methods'
  | 'yearly'
  | 'early'
  | 'extra'
  | 'frequency'
  | 'variable'
  | 'apr'
  | 'recast'
  | 'balloon'
  | 'negam'
  | 'schedule';

const BASE: FormState = {
  ...DEFAULT_FORM,
  loanAmount: '250000',
  downPayment: '0',
  rate: '6.5',
  termYears: '30',
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
};

function run(patch: Partial<FormState>, withExtras = true): LoanResult | null {
  const r = calculateLoan(toEngineInput({ ...BASE, ...patch }, withExtras));
  return r.ok ? r.result : null;
}

const n = (v: string) => Number(v.replace(/[,$\s]/g, ''));

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={`${card} my-6`} aria-labelledby="demo-heading" data-testid="demo">
      <h2 id="demo-heading" className="text-base font-semibold">
        Try it: {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Invalid() {
  return (
    <p role="alert" className="text-sm text-error-ink">
      Check the numbers above; this combination is not a valid loan.
    </p>
  );
}

function Out({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="num mt-1 text-lg font-medium" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

function LoanInputs({
  form,
  set,
}: {
  form: Partial<FormState>;
  set: (p: Partial<FormState>) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Text
        label="Loan amount"
        name="demo-amount"
        prefix="$"
        value={form.loanAmount ?? ''}
        onChange={(loanAmount) => set({ loanAmount })}
      />
      <Text
        label="Interest rate"
        name="demo-rate"
        suffix="%"
        value={form.rate ?? ''}
        onChange={(rate) => set({ rate })}
      />
      <Text
        label="Term (years)"
        name="demo-term"
        numeric
        value={form.termYears ?? ''}
        onChange={(termYears) => set({ termYears })}
      />
    </div>
  );
}

function useLoan(initial: Partial<FormState> = {}) {
  const [form, setForm] = useState<Partial<FormState>>({
    loanAmount: BASE.loanAmount,
    rate: BASE.rate,
    termYears: BASE.termYears,
    ...initial,
  });
  const set = (p: Partial<FormState>) => setForm((f) => ({ ...f, ...p }));
  return { form, set };
}

/** One payment at a time, with an optional animation through the loan. */
function Walk() {
  const { form, set } = useLoan();
  const result = useMemo(() => run(form), [form]);
  const rows = result?.schedule.filter((r) => r.kind === 'scheduled') ?? [];
  const [k, setK] = useState(1);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const count = rows.length;
  const idx = Math.min(Math.max(k, 1), Math.max(count, 1));
  const row = rows[idx - 1];

  useEffect(() => {
    if (!playing) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = reduce ? Math.max(1, Math.round(count / 6)) : Math.max(1, Math.round(count / 120));
    timer.current = setInterval(
      () =>
        setK((v) => {
          if (v >= count) {
            setPlaying(false);
            return count;
          }
          return Math.min(count, v + step);
        }),
      reduce ? 900 : 60,
    );
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing, count]);

  return (
    <Frame title="walk through the loan, one payment at a time">
      <LoanInputs form={form} set={set} />
      {row ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label htmlFor="walk-k" className="text-sm font-medium">
              Payment {idx} of {count}
            </label>
            <input
              id="walk-k"
              type="range"
              min={1}
              max={count}
              value={idx}
              onChange={(e) => setK(Number(e.target.value))}
              className="w-full max-w-md accent-[#006d77]"
            />
            <button
              type="button"
              className={button}
              onClick={() => {
                if (!playing && idx >= count) setK(1);
                setPlaying((p) => !p);
              }}
            >
              {playing ? 'Pause' : 'Play'}
            </button>
          </div>
          <div className="mt-4" aria-hidden>
            <div className="flex h-6 w-full max-w-xl overflow-hidden rounded">
              <div
                style={{
                  width: `${(n(row.interest) / n(row.totalPayment)) * 100}%`,
                  background: C.interest,
                }}
              />
              <div
                style={{
                  width: `${(n(row.principal) / n(row.totalPayment)) * 100}%`,
                  background: C.principal,
                  marginLeft: 2,
                }}
              />
            </div>
          </div>
          <dl className="mt-3 grid gap-3 sm:grid-cols-4" aria-live={playing ? 'off' : 'polite'}>
            <Out label="Date" value={formatDate(row.date)} />
            <Out label="Interest" value={formatMoney(row.interest)} testId="walk-interest" />
            <Out label="Principal" value={formatMoney(row.principal)} testId="walk-principal" />
            <Out label="Balance after" value={formatMoney(row.endingBalance)} />
          </dl>
          <p className="mt-2 text-sm text-muted">
            <span
              className="mr-1 inline-block h-2.5 w-2.5 rounded-full"
              style={{ background: C.interest }}
              aria-hidden
            />
            Interest is{' '}
            {formatPercent(((n(row.interest) / n(row.totalPayment)) * 100).toFixed(1), 1)} of this
            payment;
            <span
              className="mx-1 inline-block h-2.5 w-2.5 rounded-full"
              style={{ background: C.principal }}
              aria-hidden
            />
            principal is the rest.
          </p>
        </>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function Methods() {
  const [balance, setBalance] = useState('250000');
  const [rate, setRate] = useState('6.5');
  const b = n(balance);
  const r = n(rate) / 100;
  const ok = b > 0 && r >= 0 && r < 1;
  const cents = (v: number) => (Math.round(v * 100) / 100).toFixed(2);
  return (
    <Frame title="one month's interest, three ways">
      <div className="grid gap-3 sm:grid-cols-2">
        <Text label="Balance" name="m-balance" prefix="$" value={balance} onChange={setBalance} />
        <Text label="Interest rate" name="m-rate" suffix="%" value={rate} onChange={setRate} />
      </div>
      {ok ? (
        <div
          className="relative mt-4 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Interest by method, scrollable"
        >
          <table
            className="w-full min-w-[28rem] border-collapse text-right text-sm"
            data-testid="methods-table"
          >
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className={`${cell} text-left`}>
                  Method
                </th>
                <th scope="col" className={cell}>
                  28-day month
                </th>
                <th scope="col" className={cell}>
                  30-day month
                </th>
                <th scope="col" className={cell}>
                  31-day month
                </th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Monthly (rate ÷ 12)', () => b * (r / 12)],
                  ['Actual/365 (daily, 365-day year)', (days: number) => (b * r * days) / 365],
                  ['Actual/360 (daily, 360-day year)', (days: number) => (b * r * days) / 360],
                ] as [string, (days: number) => number][]
              ).map(([label, f]) => (
                <tr key={label} className="border-t border-border">
                  <th scope="row" className={`${cell} text-left font-normal`}>
                    {label}
                  </th>
                  {[28, 30, 31].map((dd) => (
                    <td key={dd} className={`${cell} num`}>
                      {formatMoney(cents(f(dd)))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function Yearly() {
  const { form, set } = useLoan();
  const result = useMemo(() => run(form), [form]);
  const data = useMemo(() => {
    if (!result) return [];
    const years = new Map<number, { year: number; Interest: number; Principal: number }>();
    for (const r of result.schedule) {
      const y = Number(r.date.slice(0, 4));
      const e = years.get(y) ?? { year: y, Interest: 0, Principal: 0 };
      e.Interest += n(r.interest);
      e.Principal += n(r.principal);
      years.set(y, e);
    }
    return [...years.values()];
  }, [result]);
  return (
    <Frame title="interest and principal, year by year">
      <LoanInputs form={form} set={set} />
      {result ? (
        <>
          <div className="mt-4 h-64" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                <CartesianGrid stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="year"
                  stroke="#e5e7eb"
                  tick={{ fill: '#6b7280', fontSize: 12 }}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  width={64}
                  stroke="#e5e7eb"
                  tick={{ fill: '#6b7280', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => `$${Math.round(v).toLocaleString('en-US')}`}
                />
                <Tooltip formatter={(v) => formatMoney(Number(v).toFixed(2))} />
                <Legend />
                <Bar dataKey="Interest" stackId="a" fill={C.interest} isAnimationActive={false} />
                <Bar
                  dataKey="Principal"
                  stackId="a"
                  fill={C.principal}
                  stroke="#fff"
                  strokeWidth={1}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer font-medium text-primary">
              Show the data as a table
            </summary>
            <div
              className="relative mt-2 max-h-64 overflow-auto"
              tabIndex={0}
              role="region"
              aria-label="Yearly totals, scrollable"
            >
              <table className="w-full border-collapse text-right text-sm">
                <thead>
                  <tr className="text-xs text-muted">
                    <th scope="col" className={`${cell} text-left`}>
                      Year
                    </th>
                    <th scope="col" className={cell}>
                      Interest
                    </th>
                    <th scope="col" className={cell}>
                      Principal
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((y) => (
                    <tr key={y.year} className="border-t border-border">
                      <th scope="row" className={`${cell} text-left font-normal`}>
                        {y.year}
                      </th>
                      <td className={`${cell} num`}>{formatMoney(y.Interest.toFixed(2))}</td>
                      <td className={`${cell} num`}>{formatMoney(y.Principal.toFixed(2))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function Early() {
  const { form, set } = useLoan();
  const result = useMemo(() => run(form), [form]);
  const rows = result?.schedule.filter((r) => r.kind === 'scheduled') ?? [];
  const picks = [
    ...new Set([
      1,
      Math.round(rows.length / 4),
      Math.round(rows.length / 2),
      Math.round((rows.length * 3) / 4),
      rows.length,
    ]),
  ].filter((k) => k >= 1);
  return (
    <Frame title="the same payment at different points in the loan">
      <LoanInputs form={form} set={set} />
      {result ? (
        <div
          className="relative mt-4 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Payments compared, scrollable"
        >
          <table
            className="w-full min-w-[30rem] border-collapse text-right text-sm"
            data-testid="early-table"
          >
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className={`${cell} text-left`}>
                  Payment
                </th>
                <th scope="col" className={cell}>
                  Balance before
                </th>
                <th scope="col" className={cell}>
                  Interest
                </th>
                <th scope="col" className={cell}>
                  Principal
                </th>
                <th scope="col" className={cell}>
                  Interest share
                </th>
              </tr>
            </thead>
            <tbody>
              {picks.map((k) => {
                const r = rows[k - 1]!;
                return (
                  <tr key={k} className="border-t border-border">
                    <th scope="row" className={`${cell} text-left font-normal`}>
                      {k} ({formatDate(r.date)})
                    </th>
                    <td className={`${cell} num`}>{formatMoney(r.beginningBalance)}</td>
                    <td className={`${cell} num`}>{formatMoney(r.interest)}</td>
                    <td className={`${cell} num`}>{formatMoney(r.principal)}</td>
                    <td className={`${cell} num`}>
                      {((n(r.interest) / n(r.totalPayment)) * 100).toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function Extra() {
  const { form, set } = useLoan();
  const [extra, setExtra] = useState('200');
  const base = useMemo(() => run(form), [form]);
  const withExtra = useMemo(
    () =>
      run({
        ...form,
        recurring:
          n(extra) > 0
            ? [
                {
                  amount: extra,
                  frequency: 'per-payment',
                  startDate: BASE.firstPaymentDate,
                  endDate: '',
                  increaseKind: 'none',
                  increaseValue: '0',
                },
              ]
            : [],
      }),
    [form, extra],
  );
  return (
    <Frame title="add a little to every payment">
      <LoanInputs form={form} set={set} />
      <div className="mt-3 w-60">
        <Text
          label="Extra principal each payment"
          name="demo-extra"
          prefix="$"
          value={extra}
          onChange={setExtra}
        />
      </div>
      {base && withExtra ? (
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <Out
            label="Interest saved"
            value={formatMoney(
              (n(base.summary.totalInterest) - n(withExtra.summary.totalInterest)).toFixed(2),
            )}
            testId="extra-saved"
          />
          <Out
            label="Payments saved"
            value={`${base.summary.numberOfPayments - withExtra.summary.numberOfPayments}`}
          />
          <Out label="New payoff date" value={formatDate(withExtra.summary.payoffDate)} />
        </dl>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function Frequency() {
  const { form, set } = useLoan();
  const options: [string, Partial<FormState>][] = [
    ['Monthly', {}],
    ['Biweekly (half the yearly total, 26 times)', { frequency: 'biweekly' }],
    [
      'Accelerated biweekly (half the monthly payment, 26 times)',
      { strategy: 'accelerated-biweekly' },
    ],
  ];
  const results = options.map(([label, p]) => [label, run({ ...form, ...p })] as const);
  return (
    <Frame title="monthly, biweekly and accelerated biweekly">
      <LoanInputs form={form} set={set} />
      {results.every(([, r]) => r) ? (
        <div
          className="relative mt-4 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Payment frequencies compared, scrollable"
        >
          <table
            className="w-full min-w-[32rem] border-collapse text-right text-sm"
            data-testid="frequency-demo"
          >
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className={`${cell} text-left`}>
                  Schedule
                </th>
                <th scope="col" className={cell}>
                  Payment
                </th>
                <th scope="col" className={cell}>
                  Total interest
                </th>
                <th scope="col" className={cell}>
                  Paid off
                </th>
              </tr>
            </thead>
            <tbody>
              {results.map(([label, r]) => (
                <tr key={label} className="border-t border-border">
                  <th scope="row" className={`${cell} text-left font-normal`}>
                    {label}
                  </th>
                  <td className={`${cell} num`}>{formatMoney(r!.schedule[0]!.totalPayment)}</td>
                  <td className={`${cell} num`}>{formatMoney(r!.summary.totalInterest)}</td>
                  <td className={`${cell} num`}>{formatDate(r!.summary.payoffDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function Variable() {
  const { form, set } = useLoan();
  const [years, setYears] = useState('5');
  const [newRate, setNewRate] = useState('8.5');
  const fixed = useMemo(() => run(form), [form]);
  const changeDate = `${2026 + Math.max(1, Math.round(n(years)) || 1)}-01-15`;
  const variable = useMemo(
    () => run({ ...form, rateMode: 'changes', rateChanges: [{ date: changeDate, rate: newRate }] }),
    [form, changeDate, newRate],
  );
  const after = variable?.schedule.find(
    (r) => n(r.ratePercent) !== n(variable.schedule[0]!.ratePercent),
  );
  return (
    <Frame title="what happens if the rate goes up">
      <LoanInputs form={form} set={set} />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Text
          label="Rate changes after (years)"
          name="demo-years"
          numeric
          value={years}
          onChange={setYears}
        />
        <Text
          label="New rate"
          name="demo-newrate"
          suffix="%"
          value={newRate}
          onChange={setNewRate}
        />
      </div>
      {fixed && variable && after ? (
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <Out label="Payment, fixed rate" value={formatMoney(fixed.schedule[0]!.totalPayment)} />
          <Out
            label="Payment after the change"
            value={formatMoney(after.totalPayment)}
            testId="variable-after"
          />
          <Out
            label="Extra interest over the loan"
            value={formatMoney(
              (n(variable.summary.totalInterest) - n(fixed.summary.totalInterest)).toFixed(2),
            )}
          />
        </dl>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function Apr() {
  const { form, set } = useLoan();
  const [fees, setFees] = useState('5000');
  const r = useMemo(() => run({ ...form, originationFees: fees }), [form, fees]);
  return (
    <Frame title="how fees raise the APR">
      <LoanInputs form={form} set={set} />
      <div className="mt-3 w-60">
        <Text
          label="Fees paid at closing"
          name="demo-fees"
          prefix="$"
          value={fees}
          onChange={setFees}
        />
      </div>
      {r ? (
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <Out label="Note rate" value={formatPercent(r.summary.noteRatePercent)} />
          <Out label="APR" value={formatPercent(r.summary.aprPercent)} testId="apr-value" />
          <Out
            label="Payment (fees do not change it)"
            value={formatMoney(r.schedule[0]!.totalPayment)}
          />
        </dl>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function Recast() {
  const { form, set } = useLoan();
  const [lump, setLump] = useState('50000');
  const [refiRate, setRefiRate] = useState('5.5');
  const [costs, setCosts] = useState('4000');
  const base = useMemo(() => run(form), [form]);
  const at = 60;
  const row = base?.schedule.filter((r) => r.kind === 'scheduled')[at - 1];
  const remaining = base ? base.summary.numberOfPayments - at : 0;
  const recast = useMemo(
    () => (row ? run({ ...form, recasts: [{ date: row.date, amount: lump, fee: '250' }] }) : null),
    [form, row, lump],
  );
  const recastRow = recast?.schedule.find((r) => row && r.date > row.date);
  const refi = useMemo(
    () =>
      row
        ? run({
            ...form,
            loanAmount: (n(row.endingBalance) + n(costs)).toFixed(2),
            rate: refiRate,
            termYears: String(Math.round(remaining / 12)),
            termExtraMonths: '0',
          })
        : null,
    [form, row, costs, refiRate, remaining],
  );
  return (
    <Frame title="after five years: recast or refinance?">
      <LoanInputs form={form} set={set} />
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Text
          label="Lump sum for a recast"
          name="demo-lump"
          prefix="$"
          value={lump}
          onChange={setLump}
        />
        <Text
          label="Refinance rate"
          name="demo-refi"
          suffix="%"
          value={refiRate}
          onChange={setRefiRate}
        />
        <Text
          label="Refinance costs (added to the loan)"
          name="demo-costs"
          prefix="$"
          value={costs}
          onChange={setCosts}
        />
      </div>
      {base && recastRow && refi ? (
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <Out label="Payment today" value={formatMoney(base.schedule[0]!.totalPayment)} />
          <Out
            label="After a recast ($250 fee, same rate)"
            value={formatMoney(recastRow.totalPayment)}
            testId="recast-payment"
          />
          <Out
            label="After refinancing the balance"
            value={formatMoney(refi.schedule[0]!.totalPayment)}
          />
        </dl>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function Balloon() {
  const { form, set } = useLoan({ termYears: '7' });
  const [amortYears, setAmortYears] = useState('30');
  const r = useMemo(() => run({ ...form, amortizationYears: amortYears }), [form, amortYears]);
  const last = r?.schedule.at(-1);
  return (
    <Frame title="a 7-year balloon paid like a 30-year loan">
      <LoanInputs form={form} set={set} />
      <div className="mt-3 w-60">
        <Text
          label="Payment calculated over (years)"
          name="demo-amort"
          numeric
          value={amortYears}
          onChange={setAmortYears}
        />
      </div>
      {r && last ? (
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <Out label="Regular payment" value={formatMoney(r.schedule[0]!.totalPayment)} />
          <Out
            label="Balloon (last payment)"
            value={formatMoney(last.totalPayment)}
            testId="balloon-amount"
          />
          <Out label="Due on" value={formatDate(last.date)} />
        </dl>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

function NegAm() {
  const [balance, setBalance] = useState('250000');
  const [rate, setRate] = useState('6.5');
  const [payment, setPayment] = useState('1000');
  const rows = useMemo(() => {
    let b = Math.round(n(balance) * 100);
    const r = n(rate) / 1200;
    const p = Math.round(n(payment) * 100);
    if (!(b > 0) || !(r >= 0) || !(p >= 0)) return null;
    const out: { m: number; interest: number; unpaid: number; end: number }[] = [];
    for (let m = 1; m <= 12; m++) {
      const i = Math.round(b * r);
      const unpaid = Math.max(0, i - p);
      b = b + i - p;
      out.push({ m, interest: i / 100, unpaid: unpaid / 100, end: b / 100 });
    }
    return out;
  }, [balance, rate, payment]);
  return (
    <Frame title="a payment smaller than the interest">
      <div className="grid gap-3 sm:grid-cols-3">
        <Text label="Balance" name="na-balance" prefix="$" value={balance} onChange={setBalance} />
        <Text label="Interest rate" name="na-rate" suffix="%" value={rate} onChange={setRate} />
        <Text
          label="Monthly payment"
          name="na-payment"
          prefix="$"
          value={payment}
          onChange={setPayment}
        />
      </div>
      {rows ? (
        <>
          <p className="mt-3 text-sm" data-testid="negam-growth">
            After a year the balance is {formatMoney(rows.at(-1)!.end.toFixed(2))}:{' '}
            {rows.at(-1)!.end > n(balance)
              ? `${formatMoney((rows.at(-1)!.end - n(balance)).toFixed(2))} more than you borrowed.`
              : 'the payment covers the interest, so the balance goes down.'}
          </p>
          <div
            className="relative mt-3 max-h-64 overflow-auto"
            tabIndex={0}
            role="region"
            aria-label="First year, scrollable"
          >
            <table className="w-full border-collapse text-right text-sm">
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className={`${cell} text-left`}>
                    Month
                  </th>
                  <th scope="col" className={cell}>
                    Interest
                  </th>
                  <th scope="col" className={cell}>
                    Unpaid, added to balance
                  </th>
                  <th scope="col" className={cell}>
                    Balance
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.m} className="border-t border-border">
                    <th scope="row" className={`${cell} text-left font-normal`}>
                      {r.m}
                    </th>
                    <td className={`${cell} num`}>{formatMoney(r.interest.toFixed(2))}</td>
                    <td className={`${cell} num`}>{formatMoney(r.unpaid.toFixed(2))}</td>
                    <td className={`${cell} num`}>{formatMoney(r.end.toFixed(2))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

const COLUMN_NOTES: [string, string][] = [
  ['Date', 'When the payment is due.'],
  ['Payment', 'What you pay: interest plus principal (plus any fees).'],
  ['Interest', 'The balance before the payment times the periodic rate.'],
  ['Principal', 'The rest of the payment; it reduces what you owe.'],
  ['Balance', 'What you still owe after the payment: last balance minus principal.'],
];

function Schedule() {
  const { form, set } = useLoan();
  const r = useMemo(() => run(form), [form]);
  const rows = r?.schedule.slice(0, 6) ?? [];
  return (
    <Frame title="the first six rows of a schedule">
      <LoanInputs form={form} set={set} />
      {r ? (
        <>
          <div
            className="relative mt-4 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="First rows of the schedule, scrollable"
          >
            <table
              className="w-full min-w-[34rem] border-collapse text-right text-sm"
              data-testid="schedule-demo"
            >
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className={`${cell} text-left`}>
                    #
                  </th>
                  {COLUMN_NOTES.map(([c]) => (
                    <th key={c} scope="col" className={cell}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.number} className="border-t border-border">
                    <th scope="row" className={`${cell} text-left font-normal`}>
                      {x.paymentNumber}
                    </th>
                    <td className={cell}>{formatDate(x.date)}</td>
                    <td className={`${cell} num`}>{formatMoney(x.totalPayment)}</td>
                    <td className={`${cell} num`}>{formatMoney(x.interest)}</td>
                    <td className={`${cell} num`}>{formatMoney(x.principal)}</td>
                    <td className={`${cell} num`}>{formatMoney(x.endingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            {COLUMN_NOTES.map(([c, t]) => (
              <div key={c}>
                <dt className="inline font-medium">{c}: </dt>
                <dd className="inline text-muted">{t}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <Invalid />
      )}
    </Frame>
  );
}

const DEMOS: Record<DemoKey, () => React.JSX.Element> = {
  walk: Walk,
  methods: Methods,
  yearly: Yearly,
  early: Early,
  extra: Extra,
  frequency: Frequency,
  variable: Variable,
  apr: Apr,
  recast: Recast,
  balloon: Balloon,
  negam: NegAm,
  schedule: Schedule,
};

export function Demo({ name }: { name: DemoKey }) {
  const C = DEMOS[name];
  return <C />;
}
