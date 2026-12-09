'use client';

import {
  addMonths,
  calculateLoan,
  compareLoans,
  d,
  type FieldError,
  type LoanInputRaw,
  type LoanMetrics,
  type LoanResult,
} from '@acp/engine';
import { useMemo } from 'react';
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
import { Text } from '@/components/advanced/Editors';
import { Field, inputClass } from '@/components/calculator/Field';
import { localToday } from '@/components/calculator/useLoanWorkspace';
import { formatDate, formatMoney, formatPercent } from '@/lib/format';
import { packRecord, unpackRecord, useUrlState } from '@/lib/urlState';

/* Validated categorical order (dataviz checks, light surface): blue, orange, aqua, yellow. Orange,
   aqua and yellow are under 3:1 against white, so lines carry a legend and the table holds values. */
const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600'];
const card = 'rounded-xl border border-border bg-surface p-5 shadow-xs';
const cell = 'px-2 py-1.5';

type Structure = 'fixed' | 'interest-only' | 'balloon';

interface LoanSpec {
  name: string;
  price: string;
  down: string;
  rate: string;
  apr: string;
  termYears: string;
  frequency: string;
  originationFees: string;
  closingCosts: string;
  financedFees: string;
  structure: Structure;
  /** Interest-only years, or amortization years for a balloon. */
  structureYears: string;
}

const FIELDS = [
  'name',
  'price',
  'down',
  'rate',
  'apr',
  'termYears',
  'frequency',
  'originationFees',
  'closingCosts',
  'financedFees',
  'structure',
  'structureYears',
] as const;

const BLANK: LoanSpec = {
  name: '',
  price: '400000',
  down: '80000',
  rate: '6.5',
  apr: '',
  termYears: '30',
  frequency: 'monthly',
  originationFees: '0',
  closingCosts: '0',
  financedFees: '0',
  structure: 'fixed',
  structureYears: '',
};

interface State {
  start: string;
  income: string;
  loans: LoanSpec[];
}

const defaults = (): State => ({
  start: localToday(),
  income: '',
  loans: [
    { ...BLANK, name: '30-year fixed' },
    { ...BLANK, name: '30-year with 1 point', rate: '6.25', originationFees: '3200' },
    { ...BLANK, name: '15-year fixed', rate: '5.875', termYears: '15' },
  ],
});

function encode(s: State) {
  const p = new URLSearchParams();
  p.set('sd', s.start);
  if (s.income) p.set('inc', s.income);
  s.loans.forEach((l, i) => p.set(`l${i + 1}`, packRecord(l, FIELDS)));
  return p;
}

function decode(p: URLSearchParams): State | null {
  if (!p.has('l1')) return null;
  const loans = [1, 2, 3, 4]
    .map((i) => p.get(`l${i}`))
    .filter((x): x is string => x !== null)
    .map((t) => unpackRecord(t, FIELDS, BLANK));
  return { start: p.get('sd') ?? localToday(), income: p.get('inc') ?? '', loans };
}

function toInput(l: LoanSpec, start: string): LoanInputRaw {
  const years = Number(l.termYears);
  const sy = l.structureYears.trim() ? Math.round(Number(l.structureYears) * 12) : NaN;
  return {
    name: l.name,
    loanType: 'mortgage',
    loanAmount: l.price,
    downPayment: l.down,
    annualRatePercent: l.rate,
    ...(l.apr.trim() ? { statedAprPercent: l.apr } : {}),
    termMonths: Number.isFinite(years) ? Math.round(years * 12) : NaN,
    startDate: start,
    firstPaymentDate: addMonths(start, 1),
    frequency: l.frequency as LoanInputRaw['frequency'],
    // Closing costs and origination fees are both paid at closing, so both are prepaid finance charges.
    originationFees: d(l.originationFees || '0')
      .plus(l.closingCosts || '0')
      .toString(),
    financedFees: l.financedFees,
    ...(l.structure === 'interest-only' ? { interestOnlyMonths: sy } : {}),
    ...(l.structure === 'balloon' ? { amortizationMonths: sy } : {}),
  };
}

const FIELD_LABEL: Record<string, string> = {
  loanAmount: 'price',
  downPayment: 'down',
  annualRatePercent: 'rate',
  statedAprPercent: 'apr',
  termMonths: 'termYears',
  originationFees: 'originationFees',
  financedFees: 'financedFees',
  interestOnlyMonths: 'structureYears',
  amortizationMonths: 'structureYears',
};

/** Up to four loans side by side, each a full, checked engine run. */
export function LoanComparison() {
  const [state, setState, reset] = useUrlState(defaults, encode, decode);
  const runs = useMemo(
    () =>
      state.loans.map((l) => {
        const r = calculateLoan(toInput(l, state.start));
        if (!r.ok) return { result: null, errors: r.errors };
        if (!r.result.valid)
          return {
            result: null,
            errors: [
              { field: 'input', message: 'This loan failed its accuracy checks' },
            ] as FieldError[],
          };
        return { result: r.result, errors: [] as FieldError[] };
      }),
    [state],
  );
  const valid = runs.every((r) => r.result);
  const results = runs.map((r) => r.result).filter((r): r is LoanResult => r !== null);
  const metrics = useMemo(
    () => (valid && results.length ? compareLoans(results) : null),
    [valid, results],
  );
  const setLoan = (i: number, patch: Partial<LoanSpec>) =>
    setState((s) => ({ ...s, loans: s.loans.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {state.loans.map((l, i) => {
          const errs: Record<string, string> = {};
          for (const e of runs[i]!.errors) errs[FIELD_LABEL[e.field] ?? e.field] ??= e.message;
          return (
            <section
              key={i}
              className={card}
              aria-labelledby={`loan-${i}-heading`}
              style={{ borderTop: `4px solid ${COLORS[i]}` }}
            >
              <h2 id={`loan-${i}-heading`} className="text-base font-semibold">
                Loan {i + 1}
              </h2>
              <div className="mt-3 flex flex-col gap-3">
                <Text
                  label={`Loan ${i + 1} name`}
                  name={`n${i}`}
                  value={l.name}
                  onChange={(name) => setLoan(i, { name })}
                />
                <Text
                  label={`Loan ${i + 1} price or amount`}
                  name={`p${i}`}
                  prefix="$"
                  value={l.price}
                  onChange={(price) => setLoan(i, { price })}
                  error={errs.price}
                />
                <Text
                  label={`Loan ${i + 1} down payment`}
                  name={`d${i}`}
                  prefix="$"
                  value={l.down}
                  onChange={(down) => setLoan(i, { down })}
                  error={errs.down}
                />
                <Text
                  label={`Loan ${i + 1} interest rate`}
                  name={`r${i}`}
                  suffix="%"
                  value={l.rate}
                  onChange={(rate) => setLoan(i, { rate })}
                  error={errs.rate}
                />
                <Text
                  label={`Loan ${i + 1} quoted APR`}
                  name={`a${i}`}
                  suffix="%"
                  value={l.apr}
                  onChange={(apr) => setLoan(i, { apr })}
                  error={errs.apr}
                  hint="Optional"
                />
                <Text
                  label={`Loan ${i + 1} term (years)`}
                  name={`t${i}`}
                  value={l.termYears}
                  onChange={(termYears) => setLoan(i, { termYears })}
                  error={errs.termYears}
                />
                <Field label={`Loan ${i + 1} payment frequency`}>
                  {(p) => (
                    <select
                      id={p.id}
                      value={l.frequency}
                      onChange={(e) => setLoan(i, { frequency: e.target.value })}
                      className={inputClass(false)}
                    >
                      <option value="monthly">Monthly</option>
                      <option value="semimonthly">Twice a month</option>
                      <option value="biweekly">Every two weeks</option>
                      <option value="weekly">Weekly</option>
                    </select>
                  )}
                </Field>
                <Text
                  label={`Loan ${i + 1} origination fees`}
                  name={`o${i}`}
                  prefix="$"
                  value={l.originationFees}
                  onChange={(originationFees) => setLoan(i, { originationFees })}
                  error={errs.originationFees}
                  hint="Including points"
                />
                <Text
                  label={`Loan ${i + 1} closing costs`}
                  name={`c${i}`}
                  prefix="$"
                  value={l.closingCosts}
                  onChange={(closingCosts) => setLoan(i, { closingCosts })}
                />
                <Text
                  label={`Loan ${i + 1} fees added to the loan`}
                  name={`f${i}`}
                  prefix="$"
                  value={l.financedFees}
                  onChange={(financedFees) => setLoan(i, { financedFees })}
                  error={errs.financedFees}
                />
                <Field label={`Loan ${i + 1} payment structure`}>
                  {(p) => (
                    <select
                      id={p.id}
                      value={l.structure}
                      onChange={(e) =>
                        setLoan(i, {
                          structure: e.target.value as Structure,
                          structureYears:
                            e.target.value === 'interest-only'
                              ? '10'
                              : e.target.value === 'balloon'
                                ? '30'
                                : '',
                        })
                      }
                      className={inputClass(false)}
                    >
                      <option value="fixed">Fully amortizing</option>
                      <option value="interest-only">Interest-only at first</option>
                      <option value="balloon">Balloon</option>
                    </select>
                  )}
                </Field>
                {l.structure !== 'fixed' ? (
                  <Text
                    label={
                      l.structure === 'interest-only'
                        ? `Loan ${i + 1} interest-only years`
                        : `Loan ${i + 1} amortization years`
                    }
                    name={`s${i}`}
                    value={l.structureYears}
                    onChange={(structureYears) => setLoan(i, { structureYears })}
                    error={errs.structureYears}
                  />
                ) : null}
                {errs.input ? (
                  <p role="alert" className="text-xs font-medium text-error-ink">
                    {errs.input}
                  </p>
                ) : null}
                {Object.entries(errs)
                  .filter(
                    ([k]) =>
                      ![
                        'price',
                        'down',
                        'rate',
                        'apr',
                        'termYears',
                        'originationFees',
                        'financedFees',
                        'structureYears',
                        'input',
                      ].includes(k),
                  )
                  .map(([k, m]) => (
                    <p key={k} role="alert" className="text-xs font-medium text-error-ink">
                      {m}
                    </p>
                  ))}
                {state.loans.length > 2 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setState((s) => ({ ...s, loans: s.loans.filter((_, j) => j !== i) }))
                    }
                    className="self-start text-sm font-medium text-error-ink underline-offset-2 hover:underline"
                  >
                    Remove loan {i + 1}
                  </button>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        {state.loans.length < 4 ? (
          <button
            type="button"
            onClick={() =>
              setState((s) => ({
                ...s,
                loans: [...s.loans, { ...BLANK, name: `Loan ${s.loans.length + 1}` }],
              }))
            }
            className="rounded-md border border-primary px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
          >
            Add a loan
          </button>
        ) : null}
        <div className="w-64">
          <Text
            label="Your monthly income (optional)"
            name="income"
            prefix="$"
            value={state.income}
            onChange={(income) => setState((s) => ({ ...s, income }))}
            hint="Gross, before tax. Shows each payment as a share of income"
          />
        </div>
        <button
          type="button"
          onClick={reset}
          className="text-sm font-medium text-primary underline-offset-2 hover:underline"
        >
          Reset to the example loans
        </button>
      </div>

      {metrics ? (
        <ComparisonResults
          loans={state.loans}
          results={results}
          metrics={metrics}
          income={state.income}
        />
      ) : (
        <p
          role="status"
          className="rounded-xl border border-error bg-error/5 p-5 text-sm text-error-ink"
        >
          Check the highlighted fields to compare the loans.
        </p>
      )}
    </div>
  );
}

function ComparisonResults({
  loans,
  results,
  metrics,
  income,
}: {
  loans: LoanSpec[];
  results: LoanResult[];
  metrics: LoanMetrics[];
  income: string;
}) {
  const names = loans.map((l, i) => l.name || `Loan ${i + 1}`);
  const lowest = (pick: (m: LoanMetrics) => string) => {
    const v = metrics.map((m) => Number(pick(m)));
    return v.indexOf(Math.min(...v));
  };
  const inc = Number(income);
  type Row = {
    label: string;
    value: (m: LoanMetrics, i: number) => string;
    best?: (m: LoanMetrics) => string;
    group: 'Affordability' | 'Cost of borrowing';
  };
  const rows: Row[] = [
    {
      group: 'Affordability',
      label: 'Payment',
      value: (m) => formatMoney(m.payment),
      best: (m) => m.payment,
    },
    ...(inc > 0
      ? [
          {
            group: 'Affordability' as const,
            label: 'Payment as share of income',
            value: (m: LoanMetrics, i: number) =>
              `${(((Number(m.payment) * (results[i]!.input.frequency === 'monthly' ? 1 : freqPerMonth(results[i]!))) / inc) * 100).toFixed(1)}%`,
          },
        ]
      : []),
    {
      group: 'Affordability',
      label: 'Cash at closing (down payment and fees)',
      value: (_m, i) =>
        formatMoney(
          d(results[i]!.summary.downPayment).plus(results[i]!.summary.originationFees).toFixed(2),
        ),
      best: () => '0',
    },
    {
      group: 'Cost of borrowing',
      label: 'Total interest',
      value: (m) => formatMoney(m.totalInterest),
      best: (m) => m.totalInterest,
    },
    {
      group: 'Cost of borrowing',
      label: 'Total fees',
      value: (m) => formatMoney(m.totalFees),
      best: (m) => m.totalFees,
    },
    {
      group: 'Cost of borrowing',
      label: 'Total loan cost',
      value: (m) => formatMoney(m.totalLoanCost),
      best: (m) => m.totalLoanCost,
    },
    {
      group: 'Cost of borrowing',
      label: 'Five-year borrowing cost',
      value: (m) => formatMoney(m.fiveYearCost),
      best: (m) => m.fiveYearCost,
    },
    {
      group: 'Cost of borrowing',
      label: 'Balance after five years',
      value: (m) => formatMoney(m.balanceAfterFiveYears),
      best: (m) => m.balanceAfterFiveYears,
    },
    {
      group: 'Cost of borrowing',
      label: 'APR',
      value: (m) => formatPercent(m.aprPercent),
      best: (m) => m.aprPercent ?? '999',
    },
    { group: 'Cost of borrowing', label: 'Paid off', value: (m) => formatDate(m.payoffDate) },
    {
      group: 'Cost of borrowing',
      label: 'Saved against the most expensive',
      value: (m) => formatMoney(m.savingsVsHighest),
    },
    {
      group: 'Cost of borrowing',
      label: `Break-even against ${names[0]}`,
      value: (m, i) =>
        i === 0
          ? '—'
          : m.breakEvenVsFirst === null
            ? 'Never'
            : m.breakEvenVsFirst === 0
              ? 'From the start'
              : `Payment ${m.breakEvenVsFirst}`,
    },
  ];
  const chart = useMemo(() => {
    const longest = Math.max(...results.map((r) => r.summary.numberOfPayments));
    const points: Record<string, number | string>[] = [];
    for (let k = 0; k <= longest; k += 1) {
      const p: Record<string, number | string> = { k };
      results.forEach((r, i) => {
        const row = r.schedule.filter((x) => x.paymentNumber !== null)[k - 1];
        p[`b${i}`] =
          k === 0
            ? Number(r.schedule[0]?.beginningBalance ?? 0)
            : row
              ? Number(row.endingBalance)
              : 0;
      });
      points.push(p);
    }
    return points;
  }, [results]);
  const sameFrequency = results.every((r) => r.input.frequency === results[0]!.input.frequency);

  return (
    <>
      <section className={card} aria-labelledby="cmp-heading">
        <h2 id="cmp-heading" className="text-base font-semibold">
          Side by side
        </h2>
        <p className="mt-1 text-sm text-muted">
          Affordability (what you pay each month and at closing) is shown apart from the cost of
          borrowing. The lowest value in each row is marked.
        </p>
        <div
          className="relative mt-3 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Loans side by side, scrollable"
        >
          <table
            className="w-full min-w-[40rem] border-collapse text-right text-sm"
            data-testid="comparison-table"
          >
            <caption className="sr-only">Loans compared</caption>
            <thead>
              <tr>
                <td />
                {names.map((n, i) => (
                  <th key={i} scope="col" className={`${cell} align-bottom font-semibold`}>
                    <span
                      className="mr-1 inline-block h-2.5 w-2.5 rounded-full"
                      style={{ background: COLORS[i] }}
                      aria-hidden="true"
                    />
                    {n}
                  </th>
                ))}
              </tr>
            </thead>
            {(['Affordability', 'Cost of borrowing'] as const).map((g) => (
              <tbody key={g}>
                <tr>
                  <th
                    colSpan={names.length + 1}
                    scope="rowgroup"
                    className="bg-background px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-muted"
                  >
                    {g}
                  </th>
                </tr>
                {rows
                  .filter((r) => r.group === g)
                  .map((r) => {
                    const best = r.best && metrics.length > 1 ? lowest(r.best) : -1;
                    return (
                      <tr key={r.label} className="border-t border-border">
                        <th scope="row" className={`${cell} text-left font-normal text-muted`}>
                          {r.label}
                        </th>
                        {metrics.map((m, i) => (
                          <td
                            key={i}
                            className={`${cell} num ${i === best ? 'font-semibold text-primary' : ''}`}
                          >
                            {r.value(m, i)}
                            {i === best ? <span className="sr-only"> (lowest)</span> : null}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
              </tbody>
            ))}
          </table>
        </div>
        {!sameFrequency ? (
          <p className="mt-2 text-xs text-muted">
            Break-even is shown only when every loan uses the same payment frequency.
          </p>
        ) : null}
      </section>
      <figure
        className={card}
        aria-labelledby="cmp-chart-title"
        data-testid="chart-compare-balance"
      >
        <figcaption>
          <h3 id="cmp-chart-title" className="text-base font-semibold">
            Balance over time
          </h3>
          <p className="mt-0.5 text-sm text-muted">
            Remaining balance after each payment, by payment number.
          </p>
        </figcaption>
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chart} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke="#e5e7eb" vertical={false} />
              <XAxis
                dataKey="k"
                stroke="#e5e7eb"
                tick={{ fill: '#6b7280', fontSize: 12 }}
                tickLine={false}
                minTickGap={32}
              />
              <YAxis
                tickFormatter={(v: number) => (v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`)}
                width={56}
                stroke="#e5e7eb"
                tick={{ fill: '#6b7280', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                formatter={(v) => formatMoney(Number(v).toFixed(2))}
                labelFormatter={(k) => `After payment ${k}`}
              />
              <Legend
                iconType="plainline"
                wrapperStyle={{ fontSize: 12 }}
                formatter={(v: string) => <span style={{ color: '#1f2937' }}>{v}</span>}
              />
              {results.map((_, i) => (
                <Line
                  key={i}
                  name={names[i]}
                  dataKey={`b${i}`}
                  stroke={COLORS[i]}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium text-primary">
            Show the data as a table
          </summary>
          <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-border" tabIndex={0}>
            <table className="w-full border-collapse text-right text-xs">
              <caption className="sr-only">Balance every 12 payments</caption>
              <thead className="sticky top-0 bg-background text-muted">
                <tr>
                  <th scope="col" className="px-2 py-1.5 text-left font-medium">
                    After payment
                  </th>
                  {names.map((n, i) => (
                    <th key={i} scope="col" className="px-2 py-1.5 font-medium">
                      {n}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="num">
                {chart
                  .filter((_, k) => k % 12 === 0)
                  .map((p) => (
                    <tr key={String(p.k)} className="border-t border-border">
                      <th scope="row" className="px-2 py-1 text-left font-normal">
                        {p.k}
                      </th>
                      {results.map((_, i) => (
                        <td key={i} className="px-2 py-1">
                          {formatMoney(Number(p[`b${i}`]).toFixed(2))}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </details>
      </figure>
    </>
  );
}

function freqPerMonth(r: LoanResult): number {
  return (
    {
      weekly: 52,
      biweekly: 26,
      semimonthly: 24,
      monthly: 12,
      quarterly: 4,
      semiannual: 2,
      annual: 1,
    }[r.input.frequency] / 12
  );
}
