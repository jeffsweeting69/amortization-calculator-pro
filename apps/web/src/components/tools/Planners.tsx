'use client';

import {
  addMonths,
  affordability,
  planDebtPayoff,
  termForPayment,
  type DebtPlan,
  type FieldError,
} from '@acp/engine';
import { useMemo, type ReactNode } from 'react';
import { ListEditor, Section, Text } from '@/components/advanced/Editors';
import { Stat } from '@/components/calculator/Results';
import { localToday } from '@/components/calculator/useLoanWorkspace';
import { ScheduleExplorer } from '@/components/schedule/ScheduleExplorer';
import { formatDate, formatDuration, formatMoney } from '@/lib/format';
import { packRecord, unpackRecord, useUrlState } from '@/lib/urlState';

const card = 'rounded-3xl border border-border-button-default bg-background-primary-default p-5';
const cell = 'px-2 py-1.5';
const disclaimer = (
  <p className="text-xs text-muted">
    Estimates only, not lender data or financial advice. Calculated in your browser; nothing you
    enter leaves this device.
  </p>
);

/** Flat string state mapped to short URL keys. */
function flatUrl<S extends Record<string, string>>(
  keys: Record<keyof S, string>,
  defaults: () => S,
  required: string,
) {
  const encode = (s: S) => {
    const p = new URLSearchParams();
    (Object.keys(keys) as (keyof S)[]).forEach((k) => {
      if (s[k]) p.set(keys[k], String(s[k]));
    });
    return p;
  };
  const decode = (p: URLSearchParams): S | null => {
    if (!p.has(required)) return null;
    const s = defaults();
    (Object.keys(keys) as (keyof S)[]).forEach((k) => {
      const v = p.get(keys[k]);
      if (v !== null) (s as Record<string, string>)[k as string] = v.slice(0, 40);
    });
    return s;
  };
  return { encode, decode };
}

function Layout({ form, results }: { form: ReactNode; results: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5">{form}</div>
      <div className="flex flex-col gap-5" aria-label="Results">
        {results}
        {disclaimer}
      </div>
    </div>
  );
}

function Problems({ errors, shown }: { errors: FieldError[]; shown: string[] }) {
  const rest = errors.filter((e) => !shown.includes(e.field));
  return (
    <div
      role="status"
      className="rounded-3xl border border-error bg-error/5 p-5 text-sm text-error-ink"
    >
      <p className="font-semibold">Check the highlighted fields to see your results.</p>
      {rest.length ? (
        <ul className="mt-2 list-disc pl-5">
          {rest.map((e) => (
            <li key={e.field + e.message}>{e.message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const byField = (errors: FieldError[]) =>
  Object.fromEntries(errors.map((e) => [e.field, e.message]).reverse()) as Record<string, string>;

/* ------------------------------------------------------------------ Loan term */

type TermState = { amount: string; rate: string; payment: string; start: string };
const termDefaults = (): TermState => ({
  amount: '25000',
  rate: '7.5',
  payment: '500',
  start: localToday(),
});
const termUrl = flatUrl<TermState>(
  { amount: 'a', rate: 'r', payment: 'p', start: 'sd' },
  termDefaults,
  'a',
);

/** How long a payment takes to repay a loan. */
export function LoanTermCalculator() {
  const [s, setS, reset] = useUrlState(termDefaults, termUrl.encode, termUrl.decode);
  const set = (patch: Partial<TermState>) => setS((x) => ({ ...x, ...patch }));
  const outcome = useMemo(
    () =>
      termForPayment(
        {
          loanAmount: s.amount,
          annualRatePercent: s.rate,
          startDate: s.start,
          firstPaymentDate: addMonths(s.start, 1),
        },
        s.payment,
      ),
    [s],
  );
  const e = outcome.ok ? {} : byField(outcome.errors);
  return (
    <Layout
      form={
        <>
          <Section id="term-inputs" title="Your loan">
            <div className="grid gap-3 sm:grid-cols-2">
              <Text
                label="Loan amount"
                name="amount"
                prefix="$"
                value={s.amount}
                onChange={(amount) => set({ amount })}
                error={e.loanAmount}
              />
              <Text
                label="Interest rate"
                name="rate"
                suffix="%"
                value={s.rate}
                onChange={(rate) => set({ rate })}
                error={e.annualRatePercent}
              />
              <Text
                label="Monthly payment"
                name="payment"
                prefix="$"
                value={s.payment}
                onChange={(payment) => set({ payment })}
                error={e.payment}
              />
            </div>
          </Section>
          <button
            type="button"
            onClick={reset}
            className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline"
          >
            Reset to the example
          </button>
        </>
      }
      results={
        outcome.ok ? (
          <>
            <section
              className="rounded-3xl bg-accent-800 p-6 text-white"
              aria-labelledby="term-hero"
              aria-live="polite"
            >
              <h2 id="term-hero" className="text-sm font-medium text-white/90">
                Time to repay
              </h2>
              <p className="num mt-1 text-4xl font-medium" data-testid="term-months">
                {formatDuration(outcome.months, 12)}
              </p>
              <p className="mt-2 text-sm text-white/90">
                {outcome.months} payments, the last one{' '}
                {formatMoney(outcome.result.summary.finalPayment.payment)}, paid off{' '}
                {formatDate(outcome.result.summary.payoffDate)}.
              </p>
            </section>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Stat
                label="Total interest"
                value={formatMoney(outcome.result.summary.totalInterest)}
              />
              <Stat label="Total paid" value={formatMoney(outcome.result.summary.totalPayments)} />
              <Stat
                label="First payment's interest"
                value={formatMoney(outcome.result.schedule[0]!.interest)}
              />
            </dl>
            <ScheduleExplorer result={outcome.result} />
          </>
        ) : (
          <Problems
            errors={outcome.errors}
            shown={['loanAmount', 'annualRatePercent', 'payment']}
          />
        )
      }
    />
  );
}

/* ------------------------------------------------------------------ Affordability */

type AffordState = {
  income: string;
  debts: string;
  down: string;
  rate: string;
  termYears: string;
  tax: string;
  insurance: string;
  hoa: string;
  pmi: string;
  front: string;
  back: string;
};
const affordDefaults = (): AffordState => ({
  income: '9000',
  debts: '600',
  down: '50000',
  rate: '6.5',
  termYears: '30',
  tax: '1.1',
  insurance: '1800',
  hoa: '0',
  pmi: '0.5',
  front: '28',
  back: '36',
});
const affordUrl = flatUrl<AffordState>(
  {
    income: 'i',
    debts: 'd',
    down: 'dp',
    rate: 'r',
    termYears: 'ty',
    tax: 'pt',
    insurance: 'hi',
    hoa: 'hoa',
    pmi: 'pm',
    front: 'fr',
    back: 'br',
  },
  affordDefaults,
  'i',
);

/** Highest home price whose full monthly housing cost fits within debt-to-income ratios. */
export function AffordabilityCalculator() {
  const [s, setS, reset] = useUrlState(affordDefaults, affordUrl.encode, affordUrl.decode);
  const set = (patch: Partial<AffordState>) => setS((x) => ({ ...x, ...patch }));
  const start = useMemo(() => localToday(), []);
  const outcome = useMemo(
    () =>
      affordability(
        {
          monthlyIncome: s.income,
          monthlyDebts: s.debts,
          downPayment: s.down,
          ratePercent: s.rate,
          termMonths: /^\d+$/.test(s.termYears.trim()) ? Number(s.termYears) * 12 : NaN,
          propertyTaxPercent: s.tax,
          insuranceAnnual: s.insurance,
          hoaMonthly: s.hoa,
          pmiPercent: s.pmi,
          frontRatioPercent: s.front,
          backRatioPercent: s.back,
        },
        start,
        addMonths(start, 1),
      ),
    [s, start],
  );
  const e = outcome.ok ? {} : byField(outcome.errors);
  return (
    <Layout
      form={
        <>
          <Section id="income" title="Income and debts">
            <div className="grid gap-3 sm:grid-cols-2">
              <Text
                label="Monthly income before tax"
                name="income"
                prefix="$"
                value={s.income}
                onChange={(income) => set({ income })}
                error={e.monthlyIncome}
              />
              <Text
                label="Other monthly debt payments"
                name="debts"
                prefix="$"
                value={s.debts}
                onChange={(debts) => set({ debts })}
                error={e.monthlyDebts}
                hint="Car, student loans, card minimums"
              />
              <Text
                label="Down payment"
                name="down"
                prefix="$"
                value={s.down}
                onChange={(down) => set({ down })}
                error={e.downPayment}
              />
            </div>
          </Section>
          <Section id="mortgage" title="Mortgage and housing costs">
            <div className="grid gap-3 sm:grid-cols-2">
              <Text
                label="Interest rate"
                name="rate"
                suffix="%"
                value={s.rate}
                onChange={(rate) => set({ rate })}
                error={e.ratePercent}
              />
              <Text
                label="Term (years)"
                name="termYears"
                value={s.termYears}
                onChange={(termYears) => set({ termYears })}
                error={e.termMonths ? 'Term must be 1 to 40 whole years' : undefined}
              />
              <Text
                label="Property tax (per year)"
                name="tax"
                suffix="% of price"
                value={s.tax}
                onChange={(tax) => set({ tax })}
                error={e.propertyTaxPercent}
              />
              <Text
                label="Homeowners insurance (per year)"
                name="insurance"
                prefix="$"
                value={s.insurance}
                onChange={(insurance) => set({ insurance })}
                error={e.insuranceAnnual}
              />
              <Text
                label="PMI rate (per year)"
                name="pmi"
                suffix="% of loan"
                value={s.pmi}
                onChange={(pmi) => set({ pmi })}
                error={e.pmiPercent}
              />
              <Text
                label="HOA dues (per month)"
                name="hoa"
                prefix="$"
                value={s.hoa}
                onChange={(hoa) => set({ hoa })}
                error={e.hoaMonthly}
              />
              <Text
                label="Housing cost limit"
                name="front"
                suffix="% of income"
                value={s.front}
                onChange={(front) => set({ front })}
                error={e.frontRatioPercent}
                hint="Often 28%"
              />
              <Text
                label="All debts limit"
                name="back"
                suffix="% of income"
                value={s.back}
                onChange={(back) => set({ back })}
                error={e.backRatioPercent}
                hint="Often 36%, up to 43% to 50%"
              />
            </div>
          </Section>
          <button
            type="button"
            onClick={reset}
            className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline"
          >
            Reset to the example
          </button>
        </>
      }
      results={
        outcome.ok ? (
          (() => {
            const a = outcome.affordability;
            return (
              <>
                <section
                  className="rounded-3xl bg-accent-800 p-6 text-white"
                  aria-labelledby="afford-hero"
                  aria-live="polite"
                >
                  <h2 id="afford-hero" className="text-sm font-medium text-white/90">
                    Home price you could afford
                  </h2>
                  <p className="num mt-1 text-4xl font-medium" data-testid="max-price">
                    {formatMoney(a.maxPrice, true)}
                  </p>
                  <p className="mt-2 text-sm text-white/90">
                    With {formatMoney(s.down || '0', true)} down, a{' '}
                    {formatMoney(a.loanAmount, true)} loan. Limited by your {a.limitedBy}: up to{' '}
                    {formatMoney(a.budget)} a month for housing.
                  </p>
                </section>
                <section className={card} aria-labelledby="afford-breakdown">
                  <h2 id="afford-breakdown" className="text-title-3-semibold text-text-primary">
                    Monthly housing cost at that price
                  </h2>
                  <table className="mt-3 w-full border-collapse text-sm">
                    <caption className="sr-only">Monthly housing cost</caption>
                    <tbody>
                      {(
                        [
                          ['Principal and interest', a.principalAndInterest],
                          ['Property tax', a.propertyTax],
                          ['Homeowners insurance', a.insurance],
                          ['Mortgage insurance (PMI)', a.pmi],
                          ['HOA dues', a.hoa],
                        ] as const
                      ).map(([l, v]) => (
                        <tr key={l} className="border-t border-border-button-default">
                          <th scope="row" className={`${cell} text-left font-normal`}>
                            {l}
                          </th>
                          <td className={`${cell} num text-right`}>{formatMoney(v)}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-ink font-semibold">
                        <th scope="row" className={`${cell} text-left`}>
                          Total
                        </th>
                        <td className={`${cell} num text-right`}>{formatMoney(a.totalHousing)}</td>
                      </tr>
                    </tbody>
                  </table>
                  <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Stat
                      label="Housing cost / income"
                      value={`${a.housingRatioPercent}%`}
                      note={`Limit ${s.front}%`}
                    />
                    <Stat
                      label="All debts / income"
                      value={`${a.totalDebtRatioPercent}%`}
                      note={`Limit ${s.back}%`}
                    />
                  </dl>
                  <ul className="mt-3 list-disc pl-5 text-xs text-muted">
                    {a.notes.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </section>
              </>
            );
          })()
        ) : (
          <Problems
            errors={outcome.errors}
            shown={[
              'monthlyIncome',
              'downPayment',
              'ratePercent',
              'termMonths',
              'propertyTaxPercent',
              'insuranceAnnual',
              'pmiPercent',
              'hoaMonthly',
              'frontRatioPercent',
              'backRatioPercent',
            ]}
          />
        )
      }
    />
  );
}

/* ------------------------------------------------------------------ Debt payoff */

interface DebtRow {
  name: string;
  balance: string;
  rate: string;
  min: string;
}
const DEBT_FIELDS = ['name', 'balance', 'rate', 'min'] as const;
type DebtState = { budget: string; start: string; debts: DebtRow[] };
const debtDefaults = (): DebtState => ({
  budget: '900',
  start: addMonths(localToday(), 1),
  debts: [
    { name: 'Credit card', balance: '6500', rate: '23.99', min: '195' },
    { name: 'Car loan', balance: '14000', rate: '6.9', min: '350' },
    { name: 'Medical bill', balance: '900', rate: '0', min: '50' },
  ],
});
const debtEncode = (s: DebtState) => {
  const p = new URLSearchParams();
  p.set('bud', s.budget);
  p.set('fp', s.start);
  p.set('debts', s.debts.map((x) => packRecord(x, DEBT_FIELDS)).join('_'));
  return p;
};
const debtDecode = (p: URLSearchParams): DebtState | null => {
  if (!p.has('debts')) return null;
  return {
    budget: p.get('bud') ?? '',
    start: p.get('fp') ?? addMonths(localToday(), 1),
    debts: (p.get('debts') ?? '')
      .split('_')
      .filter(Boolean)
      .slice(0, 20)
      .map((t) => unpackRecord(t, DEBT_FIELDS, { name: '', balance: '', rate: '', min: '' })),
  };
};

const STRATEGY_LABEL = {
  avalanche: 'Avalanche (highest rate first)',
  snowball: 'Snowball (smallest balance first)',
  minimums: 'Minimum payments only',
} as const;

/** Several debts: avalanche, snowball and minimum-only plans for the same budget. */
export function DebtPayoffCalculator() {
  const [s, setS, reset] = useUrlState(debtDefaults, debtEncode, debtDecode);
  const outcome = useMemo(
    () =>
      planDebtPayoff({
        debts: s.debts.map((x) => ({
          name: x.name,
          balance: x.balance,
          ratePercent: x.rate,
          minimumPayment: x.min,
        })),
        monthlyBudget: s.budget,
        firstPaymentDate: s.start,
      }),
    [s],
  );
  const e = outcome.ok ? {} : byField(outcome.errors);
  return (
    <Layout
      form={
        <>
          <Section id="debts" title="Your debts">
            <ListEditor
              items={s.debts}
              onChange={(debts) => setS((x) => ({ ...x, debts }))}
              make={() => ({
                name: `Debt ${s.debts.length + 1}`,
                balance: '1000',
                rate: '18',
                min: '35',
              })}
              addLabel="Add a debt"
              max={20}
              empty="Add each debt you want to pay off."
              itemLabel={(i) => `debt ${i + 1}`}
              render={(x, i, set) => (
                <>
                  <Text
                    label={`Debt ${i + 1} name`}
                    name={`dn-${i}`}
                    value={x.name}
                    onChange={(name) => set({ name })}
                  />
                  <Text
                    label={`Debt ${i + 1} balance`}
                    name={`db-${i}`}
                    prefix="$"
                    value={x.balance}
                    onChange={(balance) => set({ balance })}
                    error={e[`debts.${i}.balance`]}
                  />
                  <Text
                    label={`Debt ${i + 1} interest rate`}
                    name={`dr-${i}`}
                    suffix="%"
                    value={x.rate}
                    onChange={(rate) => set({ rate })}
                    error={e[`debts.${i}.ratePercent`]}
                  />
                  <Text
                    label={`Debt ${i + 1} minimum payment`}
                    name={`dm-${i}`}
                    prefix="$"
                    value={x.min}
                    onChange={(min) => set({ min })}
                    error={e[`debts.${i}.minimumPayment`]}
                  />
                </>
              )}
            />
          </Section>
          <Section id="budget" title="Your monthly budget for debts">
            <Text
              label="Total to pay each month"
              name="budget"
              prefix="$"
              value={s.budget}
              onChange={(budget) => setS((x) => ({ ...x, budget }))}
              error={e.monthlyBudget}
              hint={`At least the minimums, ${formatMoney(s.debts.reduce((a, x) => a + (Number(x.min) || 0), 0).toFixed(2))}`}
            />
          </Section>
          <button
            type="button"
            onClick={reset}
            className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline"
          >
            Reset to the example
          </button>
        </>
      }
      results={
        outcome.ok ? (
          <DebtResults plans={outcome.comparison.plans} notes={outcome.comparison.notes} />
        ) : (
          <Problems
            errors={outcome.errors}
            shown={[
              'monthlyBudget',
              ...s.debts.flatMap((_, i) => [
                `debts.${i}.balance`,
                `debts.${i}.ratePercent`,
                `debts.${i}.minimumPayment`,
              ]),
            ]}
          />
        )
      }
    />
  );
}

function DebtResults({
  plans,
  notes,
}: {
  plans: Record<'avalanche' | 'snowball' | 'minimums', DebtPlan | null>;
  notes: string[];
}) {
  const best = plans.avalanche!;
  const min = plans.minimums;
  return (
    <>
      <section
        className="rounded-3xl bg-accent-800 p-6 text-white"
        aria-labelledby="debt-hero"
        aria-live="polite"
      >
        <h2 id="debt-hero" className="text-sm font-medium text-white/90">
          Debt-free with the avalanche method
        </h2>
        <p className="num mt-1 text-4xl font-medium" data-testid="debt-free-date">
          {formatDate(best.payoffDate)}
        </p>
        <p className="mt-2 text-sm text-white/90">
          {formatDuration(best.months, 12)}, {formatMoney(best.totalInterest)} in interest
          {min ? `, against ${formatMoney(min.totalInterest)} paying only the minimums` : ''}.
        </p>
      </section>
      <section className={card} aria-labelledby="plans-heading">
        <h2 id="plans-heading" className="text-title-3-semibold text-text-primary">
          Plans compared
        </h2>
        <div
          className="relative mt-3 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Plans compared, scrollable"
        >
          <table
            className="w-full min-w-[32rem] border-collapse text-right text-sm"
            data-testid="debt-plans"
          >
            <caption className="sr-only">Payoff plans compared</caption>
            <thead className="text-xs text-muted">
              <tr>
                <th scope="col" className={`${cell} text-left font-medium`}>
                  Plan
                </th>
                <th scope="col" className={`${cell} font-medium`}>
                  Debt-free
                </th>
                <th scope="col" className={`${cell} font-medium`}>
                  Months
                </th>
                <th scope="col" className={`${cell} font-medium`}>
                  Total interest
                </th>
              </tr>
            </thead>
            <tbody className="num">
              {(Object.keys(STRATEGY_LABEL) as (keyof typeof STRATEGY_LABEL)[]).map((k) => {
                const p = plans[k];
                return (
                  <tr key={k} className="border-t border-border-button-default">
                    <th scope="row" className={`${cell} text-left font-sans font-normal`}>
                      {STRATEGY_LABEL[k]}
                    </th>
                    {p ? (
                      <>
                        <td className={cell}>{formatDate(p.payoffDate)}</td>
                        <td className={cell}>{p.months}</td>
                        <td className={cell}>{formatMoney(p.totalInterest)}</td>
                      </>
                    ) : (
                      <td colSpan={3} className={`${cell} text-muted`}>
                        Not repaid within 50 years
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      {(['avalanche', 'snowball'] as const).map((k) => {
        const p = plans[k]!;
        return (
          <section key={k} className={card} aria-labelledby={`${k}-heading`}>
            <h2 id={`${k}-heading`} className="text-title-3-semibold text-text-primary">
              {STRATEGY_LABEL[k]}: order and payoff dates
            </h2>
            <ol className="mt-3 flex flex-col gap-2 text-sm">
              {p.order.map((i, n) => (
                <li
                  key={i}
                  className="flex flex-wrap justify-between gap-2 border-t border-border-button-default pt-2"
                >
                  <span>
                    {n + 1}. {p.debts[i]!.name}
                  </span>
                  <span className="num">
                    paid off {formatDate(p.debts[i]!.payoffDate)},{' '}
                    {formatMoney(p.debts[i]!.interest)} interest
                  </span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      <ul className="list-disc pl-5 text-xs text-muted">
        {notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}
