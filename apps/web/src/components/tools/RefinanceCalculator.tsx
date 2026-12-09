'use client';

import { addMonths, analyzeRefinance, d, money, type RefinanceAnalysis } from '@acp/engine';
import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DateInput, Section, Text } from '@/components/advanced/Editors';
import { Stat } from '@/components/calculator/Results';
import { localToday } from '@/components/calculator/useLoanWorkspace';
import { formatDate, formatMoney } from '@/lib/format';
import { useUrlState } from '@/lib/urlState';

const card = 'rounded-xl border border-border bg-surface p-5 shadow-xs';
const cell = 'px-2 py-1.5';

interface State {
  balance: string;
  rate: string;
  payment: string;
  remainingYears: string;
  remainingMonths: string;
  closingDate: string;
  newRate: string;
  newTermYears: string;
  originationFees: string;
  closingCosts: string;
  points: string;
  cashOut: string;
  otherFinanced: string;
  financeCosts: '' | 'yes';
}

const KEYS: Record<keyof State, string> = {
  balance: 'b',
  rate: 'r',
  payment: 'p',
  remainingYears: 'ry',
  remainingMonths: 'rm',
  closingDate: 'cd',
  newRate: 'nr',
  newTermYears: 'nt',
  originationFees: 'of',
  closingCosts: 'cc',
  points: 'pt',
  cashOut: 'co',
  otherFinanced: 'ot',
  financeCosts: 'fc',
};

const defaults = (): State => ({
  balance: '280000',
  rate: '7.25',
  payment: '',
  remainingYears: '27',
  remainingMonths: '0',
  closingDate: localToday(),
  newRate: '6.25',
  newTermYears: '30',
  originationFees: '1500',
  closingCosts: '3500',
  points: '0',
  cashOut: '0',
  otherFinanced: '0',
  financeCosts: '',
});

function encode(s: State) {
  const p = new URLSearchParams();
  (Object.keys(KEYS) as (keyof State)[]).forEach((k) => {
    if (s[k] !== '') p.set(KEYS[k], s[k]);
  });
  return p;
}

function decode(p: URLSearchParams): State | null {
  if (!p.has('b')) return null;
  const s = defaults();
  (Object.keys(KEYS) as (keyof State)[]).forEach((k) => {
    const v = p.get(KEYS[k]);
    if (v !== null) (s as unknown as Record<string, string>)[k] = v.slice(0, 40);
  });
  s.financeCosts = s.financeCosts === 'yes' ? 'yes' : '';
  return s;
}

const toMonths = (y: string, m: string) => {
  const yy = /^\d+$/.test(y.trim()) ? Number(y) : NaN;
  const mm = m.trim() === '' ? 0 : /^\d+$/.test(m.trim()) ? Number(m) : NaN;
  return yy * 12 + mm;
};

const ERROR_FIELD: Record<string, keyof State> = {
  'current.balance': 'balance',
  'current.ratePercent': 'rate',
  'current.payment': 'payment',
  'current.remainingMonths': 'remainingYears',
  closingDate: 'closingDate',
  'newLoan.ratePercent': 'newRate',
  'newLoan.termMonths': 'newTermYears',
  'newLoan.originationFees': 'originationFees',
  'newLoan.closingCosts': 'closingCosts',
  'newLoan.pointsPercent': 'points',
  'newLoan.cashOut': 'cashOut',
  'newLoan.otherFinanced': 'otherFinanced',
};

/** Refinance analysis: the existing loan's remaining balance and term are always the baseline. */
export function RefinanceCalculator() {
  const [s, setS, reset] = useUrlState(defaults, encode, decode);
  const set = (patch: Partial<State>) => setS((x) => ({ ...x, ...patch }));
  const outcome = useMemo(
    () =>
      analyzeRefinance({
        current: {
          balance: s.balance,
          ratePercent: s.rate,
          payment: s.payment,
          remainingMonths: toMonths(s.remainingYears, s.remainingMonths),
        },
        closingDate: s.closingDate,
        newLoan: {
          ratePercent: s.newRate,
          termMonths: toMonths(s.newTermYears, '0'),
          originationFees: s.originationFees,
          closingCosts: s.closingCosts,
          pointsPercent: s.points,
          cashOut: s.cashOut,
          otherFinanced: s.otherFinanced,
          financeCosts: s.financeCosts === 'yes',
        },
      }),
    [s],
  );
  const errors: Partial<Record<keyof State, string>> = {};
  const other: string[] = [];
  if (!outcome.ok)
    for (const e of outcome.errors) {
      const k = ERROR_FIELD[e.field];
      if (k) errors[k] ??= e.message;
      else other.push(e.message);
    }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5">
        <Section id="current" title="Your current loan" intro="From your latest statement.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Text
              label="Current balance"
              name="balance"
              prefix="$"
              value={s.balance}
              onChange={(balance) => set({ balance })}
              error={errors.balance}
            />
            <Text
              label="Current interest rate"
              name="rate"
              suffix="%"
              value={s.rate}
              onChange={(rate) => set({ rate })}
              error={errors.rate}
            />
            <Text
              label="Remaining years"
              name="remainingYears"
              value={s.remainingYears}
              onChange={(remainingYears) => set({ remainingYears })}
              error={errors.remainingYears}
            />
            <Text
              label="And months"
              name="remainingMonths"
              value={s.remainingMonths}
              onChange={(remainingMonths) => set({ remainingMonths })}
            />
            <Text
              label="Current monthly payment"
              name="payment"
              prefix="$"
              value={s.payment}
              onChange={(payment) => set({ payment })}
              error={errors.payment}
              hint="Principal and interest only. Optional"
            />
          </div>
        </Section>
        <Section id="new" title="The new loan">
          <div className="grid gap-3 sm:grid-cols-2">
            <Text
              label="New interest rate"
              name="newRate"
              suffix="%"
              value={s.newRate}
              onChange={(newRate) => set({ newRate })}
              error={errors.newRate}
            />
            <Text
              label="New term (years)"
              name="newTermYears"
              value={s.newTermYears}
              onChange={(newTermYears) => set({ newTermYears })}
              error={errors.newTermYears}
            />
            <Text
              label="Origination fees"
              name="originationFees"
              prefix="$"
              value={s.originationFees}
              onChange={(originationFees) => set({ originationFees })}
              error={errors.originationFees}
            />
            <Text
              label="Closing costs"
              name="closingCosts"
              prefix="$"
              value={s.closingCosts}
              onChange={(closingCosts) => set({ closingCosts })}
              error={errors.closingCosts}
            />
            <Text
              label="Discount points"
              name="points"
              suffix="%"
              value={s.points}
              onChange={(points) => set({ points })}
              error={errors.points}
              hint="1 point = 1% of the new loan"
            />
            <Text
              label="Cash out"
              name="cashOut"
              prefix="$"
              value={s.cashOut}
              onChange={(cashOut) => set({ cashOut })}
              error={errors.cashOut}
            />
            <Text
              label="Other costs added to the loan"
              name="otherFinanced"
              prefix="$"
              value={s.otherFinanced}
              onChange={(otherFinanced) => set({ otherFinanced })}
              error={errors.otherFinanced}
              hint="For example other debts paid off"
            />
            <DateInput
              label="Closing date"
              value={s.closingDate}
              onChange={(closingDate) => set({ closingDate })}
              error={errors.closingDate}
            />
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={s.financeCosts === 'yes'}
              onChange={(e) => set({ financeCosts: e.target.checked ? 'yes' : '' })}
              className="accent-[var(--color-primary)]"
            />
            Add the fees, closing costs and points to the new loan
          </label>
        </Section>
        <button
          type="button"
          onClick={reset}
          className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline"
        >
          Reset to the example
        </button>
      </div>
      <div className="flex flex-col gap-5" aria-label="Results">
        {outcome.ok ? (
          outcome.analysis.valid ? (
            <RefinanceResults a={outcome.analysis} />
          ) : (
            <p
              role="alert"
              className="rounded-xl border border-error bg-error/5 p-5 text-sm text-error-ink"
            >
              We could not verify this calculation, so we are not showing numbers for it.
            </p>
          )
        ) : (
          <div
            role="status"
            className="rounded-xl border border-error bg-error/5 p-5 text-sm text-error-ink"
          >
            <p className="font-semibold">Check the highlighted fields to see your results.</p>
            {other.length ? (
              <ul className="mt-2 list-disc pl-5">
                {other.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function breakEvenText(months: number | null, closing: string) {
  if (months === null) return 'Never';
  if (months === 0) return 'Right away';
  return `${months} months (${formatDate(addMonths(closing, months))})`;
}

function RefinanceResults({ a }: { a: RefinanceAnalysis }) {
  const mine = a.options[0]!;
  const diff = d(mine.paymentDifference);
  const savings = d(mine.lifetimeSavings);
  const series = useMemo(() => mine.cumulativeSavings.map((v, k) => ({ k, v: Number(v) })), [mine]);
  return (
    <>
      <section
        className="rounded-xl bg-primary p-6 text-white shadow-sm"
        aria-labelledby="refi-hero"
        aria-live="polite"
      >
        <h2 id="refi-hero" className="text-sm font-medium text-white/85">
          {diff.gt(0)
            ? 'Your payment would drop by'
            : diff.lt(0)
              ? 'Your payment would rise by'
              : 'Your payment would stay the same'}
        </h2>
        <p className="num mt-1 text-4xl font-medium" data-testid="payment-difference">
          {formatMoney(money(diff.abs()))}
        </p>
        <p className="mt-2 text-sm text-white/85">
          From {formatMoney(a.current.payment)} to {formatMoney(mine.payment)} a month.{' '}
          {savings.gte(0)
            ? `Over the life of the loans you would save ${formatMoney(money(savings))}.`
            : `Over the life of the loans it would cost ${formatMoney(money(savings.abs()))} more.`}
        </p>
      </section>
      <section className={card} aria-labelledby="refi-summary">
        <h2 id="refi-summary" className="text-base font-semibold">
          Your refinance
        </h2>
        <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Stat
            label="Current payment"
            value={formatMoney(a.current.payment)}
            note={`Paid off ${formatDate(a.current.payoffDate)}`}
          />
          <Stat
            label="New payment"
            value={formatMoney(mine.payment)}
            note={`Paid off ${formatDate(mine.payoffDate)}`}
          />
          <Stat
            label="Refinancing costs"
            value={formatMoney(mine.refinanceCosts)}
            note={
              d(mine.costsPaidAtClosing).gt(0)
                ? `${formatMoney(mine.costsPaidAtClosing)} paid at closing`
                : 'Added to the new loan'
            }
          />
          <Stat
            label="Interest left on current loan"
            value={formatMoney(a.current.remainingInterest)}
          />
          <Stat
            label="Interest on new loan"
            value={formatMoney(mine.totalInterest)}
            note={`New loan amount ${formatMoney(mine.newLoanAmount)}`}
          />
          <Stat
            label="Lifetime savings"
            value={formatMoney(mine.lifetimeSavings)}
            note="Negative means it costs more"
          />
          <Stat
            label="Break-even (payments)"
            value={
              mine.paymentBreakEvenMonths === null
                ? 'Payment is not lower'
                : `${mine.paymentBreakEvenMonths} months`
            }
            note="Costs divided by the monthly saving"
          />
          <Stat
            label="Break-even (full cost)"
            value={breakEvenText(mine.breakEvenMonth, a.input.closingDate)}
            note="Counts payments, costs and the balance owed"
          />
        </dl>
        <ul className="mt-3 list-disc pl-5 text-xs text-muted">
          {a.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>
      <figure className={card} aria-labelledby="savings-title" data-testid="chart-refi-savings">
        <figcaption>
          <h3 id="savings-title" className="text-base font-semibold">
            Cumulative savings
          </h3>
          <p className="mt-0.5 text-sm text-muted">
            How far ahead (above zero) or behind refinancing leaves you each month, counting the
            balance still owed.
          </p>
        </figcaption>
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke="#e5e7eb" vertical={false} />
              <XAxis
                dataKey="k"
                stroke="#e5e7eb"
                tick={{ fill: '#6b7280', fontSize: 12 }}
                tickLine={false}
                minTickGap={32}
              />
              <YAxis
                tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                width={56}
                stroke="#e5e7eb"
                tick={{ fill: '#6b7280', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <ReferenceLine y={0} stroke="#6b7280" />
              <Tooltip
                formatter={(v) => formatMoney(Number(v).toFixed(2))}
                labelFormatter={(k) => `Month ${k}`}
              />
              <Line
                name="Savings"
                dataKey="v"
                stroke="#257de0"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium text-primary">
            Show the data as a table
          </summary>
          <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-border" tabIndex={0}>
            <table className="w-full border-collapse text-right text-xs">
              <caption className="sr-only">Savings at the end of each year</caption>
              <thead className="sticky top-0 bg-background text-muted">
                <tr>
                  <th scope="col" className="px-2 py-1.5 text-left font-medium">
                    Month
                  </th>
                  <th scope="col" className="px-2 py-1.5 font-medium">
                    Savings
                  </th>
                </tr>
              </thead>
              <tbody className="num">
                {series
                  .filter((p) => p.k % 12 === 0)
                  .map((p) => (
                    <tr key={p.k} className="border-t border-border">
                      <th scope="row" className="px-2 py-1 text-left font-normal">
                        {p.k}
                      </th>
                      <td className="px-2 py-1">{formatMoney(p.v.toFixed(2))}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </details>
      </figure>
      <section className={card} aria-labelledby="options-heading">
        <h2 id="options-heading" className="text-base font-semibold">
          Keep your loan, or refinance another way?
        </h2>
        <div
          className="relative mt-3 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Refinance options, scrollable"
        >
          <table
            className="w-full min-w-[44rem] border-collapse text-right text-sm"
            data-testid="refi-options"
          >
            <caption className="sr-only">
              Keeping the current loan against each refinance option
            </caption>
            <thead className="text-xs text-muted">
              <tr>
                <th scope="col" className={`${cell} text-left font-medium`}>
                  Option
                </th>
                <th scope="col" className={`${cell} font-medium`}>
                  Payment
                </th>
                <th scope="col" className={`${cell} font-medium`}>
                  Total interest
                </th>
                <th scope="col" className={`${cell} font-medium`}>
                  Costs
                </th>
                <th scope="col" className={`${cell} font-medium`}>
                  Break-even
                </th>
                <th scope="col" className={`${cell} font-medium`}>
                  Lifetime savings
                </th>
                <th scope="col" className={`${cell} font-medium`}>
                  Paid off
                </th>
              </tr>
            </thead>
            <tbody className="num">
              <tr className="border-t border-border bg-background">
                <th scope="row" className={`${cell} text-left font-sans font-medium`}>
                  Keep your current loan
                </th>
                <td className={cell}>{formatMoney(a.current.payment)}</td>
                <td className={cell}>{formatMoney(a.current.remainingInterest)}</td>
                <td className={cell}>$0.00</td>
                <td className={cell}>—</td>
                <td className={cell}>—</td>
                <td className={cell}>{formatDate(a.current.payoffDate)}</td>
              </tr>
              {a.options.map((o, i) => (
                <tr
                  key={o.label}
                  className={`border-t border-border ${i === 0 ? 'font-medium' : ''}`}
                >
                  <th
                    scope="row"
                    className={`${cell} text-left font-sans ${i === 0 ? 'font-medium' : 'font-normal'}`}
                  >
                    {o.label}
                  </th>
                  <td className={cell}>{formatMoney(o.payment)}</td>
                  <td className={cell}>{formatMoney(o.totalInterest)}</td>
                  <td className={cell}>{formatMoney(o.refinanceCosts)}</td>
                  <td className={cell}>
                    {o.breakEvenMonth === null
                      ? 'Never'
                      : o.breakEvenMonth === 0
                        ? 'Right away'
                        : `${o.breakEvenMonth} mo`}
                  </td>
                  <td className={cell}>{formatMoney(o.lifetimeSavings)}</td>
                  <td className={cell}>{formatDate(o.payoffDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-muted">
        Estimates only, not lender data or financial advice. Calculated in your browser; nothing you
        enter leaves this device.
      </p>
    </>
  );
}
