'use client';

import {
  analyzeHousing,
  calculateLoan,
  d,
  extraForTargetDate,
  FREQUENCIES,
  money,
  roundMoney,
  type Frequency,
  type LoanResult,
} from '@acp/engine';
import Link from 'next/link';
import { useMemo } from 'react';
import { DateInput, Section, Text, type EditorProps } from '@/components/advanced/Editors';
import { Stat } from '@/components/calculator/Results';
import { formToSearch, toEngineInput, withFirstPaymentKept, type FormState } from '@/lib/form';
import { formatDate, formatDuration, formatMoney, formatPercent } from '@/lib/format';

const card = 'rounded-3xl border border-border-button-default bg-background-primary-default p-5';
const cell = 'px-2 py-1.5';
const th = `${cell} font-medium`;

export function housingRaw(form: FormState) {
  return {
    homeValue: form.loanAmount,
    propertyTax: form.propertyTaxPercent,
    insuranceAnnual: form.insuranceAnnual,
    pmiPercent: form.pmiPercent,
    hoaMonthly: form.hoaMonthly,
  };
}

/** Taxes, insurance, PMI and HOA for the mortgage calculator. */
export function HousingEditor({ form, errors, onChange }: EditorProps) {
  return (
    <Section
      id="housing"
      title="Taxes, insurance and other housing costs"
      intro="Kept separate from principal and interest. Use your own figures where you have them."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Text
          label="Property tax (per year)"
          name="propertyTaxPercent"
          suffix="% of price"
          value={form.propertyTaxPercent}
          onChange={(propertyTaxPercent) => onChange({ propertyTaxPercent })}
          error={errors.propertyTax}
          hint="US average is about 1%"
        />
        <Text
          label="Homeowners insurance (per year)"
          name="insuranceAnnual"
          prefix="$"
          value={form.insuranceAnnual}
          onChange={(insuranceAnnual) => onChange({ insuranceAnnual })}
          error={errors.insuranceAnnual}
        />
        <Text
          label="PMI rate (per year)"
          name="pmiPercent"
          suffix="% of loan"
          value={form.pmiPercent}
          onChange={(pmiPercent) => onChange({ pmiPercent })}
          error={errors.pmiPercent}
          hint="Only charged when you put down less than 20%"
        />
        <Text
          label="HOA dues (per month)"
          name="hoaMonthly"
          prefix="$"
          value={form.hoaMonthly}
          onChange={(hoaMonthly) => onChange({ hoaMonthly })}
          error={errors.hoaMonthly}
        />
      </div>
    </Section>
  );
}

/** Monthly housing cost with principal and interest kept apart from escrow and other costs. */
export function HousingResults({
  form,
  result,
  original,
}: {
  form: FormState;
  result: LoanResult;
  original: LoanResult | null;
}) {
  const outcome = useMemo(
    () => analyzeHousing(housingRaw(form), result, original ?? result),
    [form, result, original],
  );
  if (!outcome.ok)
    return (
      <section className={card} aria-labelledby="housing-heading">
        <h2 id="housing-heading" className="text-title-3-semibold text-text-primary">
          Total monthly housing cost
        </h2>
        <ul className="mt-2 list-disc pl-5 text-sm text-error-ink" role="status">
          {outcome.errors.map((e) => (
            <li key={e.field + e.message}>{e.message}</li>
          ))}
        </ul>
      </section>
    );
  const a = outcome.analysis;
  const m = a.firstMonth;
  const rows: [string, string][] = [
    ['Principal and interest', m.principalAndInterest],
    ['Property tax', m.propertyTax],
    ['Homeowners insurance', m.insurance],
    ['Mortgage insurance (PMI)', m.pmi],
    ['HOA dues', m.hoa],
  ];
  return (
    <section className={card} aria-labelledby="housing-heading" data-testid="housing">
      <h2 id="housing-heading" className="text-title-3-semibold text-text-primary">
        Total monthly housing cost
      </h2>
      <p className="num mt-1 text-3xl font-medium" data-testid="housing-total">
        {formatMoney(m.total)}
      </p>
      <p className="text-sm text-muted">
        {formatMoney(m.principalAndInterest)} principal and interest, plus{' '}
        {formatMoney(money(d(m.total).minus(m.principalAndInterest)))} in other housing costs (
        {formatMoney(m.escrow)} usually paid through escrow).
      </p>
      <table className="mt-4 w-full border-collapse text-sm">
        <caption className="sr-only">Monthly housing cost breakdown</caption>
        <tbody>
          {rows.map(([label, value], i) => (
            <tr
              key={label}
              className={`border-t border-border-button-default ${i === 0 ? 'font-medium' : ''}`}
            >
              <th scope="row" className={`${cell} text-left font-normal`}>
                {label}
              </th>
              <td className={`${cell} num text-right`}>{formatMoney(value)}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-ink font-semibold">
            <th scope="row" className={`${cell} text-left`}>
              Total
            </th>
            <td className={`${cell} num text-right`}>{formatMoney(m.total)}</td>
          </tr>
        </tbody>
      </table>
      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Stat label="Loan-to-value" value={`${a.loanToValuePercent}%`} />
        {a.pmi.applies ? (
          <>
            <Stat
              label="PMI ends automatically"
              value={a.pmi.automaticDate ? formatDate(a.pmi.automaticDate) : 'Not before payoff'}
              note={`After payment ${a.pmi.automaticAfterPayment}; then ${formatMoney(a.afterPmi.total)} a month`}
            />
            <Stat
              label="You can ask to cancel PMI"
              value={a.pmi.requestDate ? formatDate(a.pmi.requestDate) : 'Not before payoff'}
              note="When the balance reaches 80% of the price"
            />
            <Stat
              label="Total PMI"
              value={formatMoney(a.pmi.total)}
              note={`${a.pmi.payments} payments`}
            />
          </>
        ) : (
          <Stat label="PMI" value="None" note="20% or more down" />
        )}
        <Stat
          label="Taxes, insurance and dues over the loan"
          value={formatMoney(
            money(d(a.totals.propertyTax).plus(a.totals.insurance).plus(a.totals.hoa)),
          )}
        />
        <Stat
          label="Total housing cost over the loan"
          value={formatMoney(a.totals.housingCost)}
          note="Loan cost plus every cost above"
        />
      </dl>
      <ul className="mt-3 list-disc pl-5 text-xs text-muted">
        {a.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </section>
  );
}

const DOWN_PERCENTS = ['3.5', '5', '10', '15', '20', '25'];

/** The same home with different down payments: cash needed, monthly cost, PMI and lifetime cost. */
export function DownPaymentTable({ form }: { form: FormState }) {
  const rows = useMemo(
    () =>
      DOWN_PERCENTS.map((pct) => {
        const down = roundMoney(
          d(form.loanAmount || '0')
            .times(pct)
            .div(100),
        );
        const f = { ...form, downPayment: money(down) };
        const r = calculateLoan(toEngineInput(f, false));
        if (!r.ok || !r.result.valid) return { pct, down, error: true as const };
        const h = analyzeHousing(housingRaw(f), r.result);
        if (!h.ok) return { pct, down, error: true as const };
        return { pct, down, error: false as const, result: r.result, housing: h.analysis };
      }),
    [form],
  );
  const current = d(form.downPayment || '0');
  return (
    <section className={card} aria-labelledby="down-heading">
      <h2 id="down-heading" className="text-title-3-semibold text-text-primary">
        Down payment options
      </h2>
      <p className="mt-1 text-sm text-muted">
        The same home with different down payments. Under 20% down usually means paying PMI until
        you reach 20% to 22% equity.
      </p>
      <div
        className="relative mt-3 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Down payment options, scrollable"
      >
        <table
          className="w-full min-w-[40rem] border-collapse text-right text-sm"
          data-testid="down-payment-table"
        >
          <caption className="sr-only">Down payment options</caption>
          <thead className="text-xs text-muted">
            <tr>
              <th scope="col" className={`${th} text-left`}>
                Down payment
              </th>
              <th scope="col" className={th}>
                Loan
              </th>
              <th scope="col" className={th}>
                Monthly housing cost
              </th>
              <th scope="col" className={th}>
                PMI a month
              </th>
              <th scope="col" className={th}>
                Total PMI
              </th>
              <th scope="col" className={th}>
                Total interest
              </th>
            </tr>
          </thead>
          <tbody className="num">
            {rows.map((r) => (
              <tr
                key={r.pct}
                className={`border-t border-border-button-default ${r.down.eq(current) ? 'bg-primary/5 font-medium' : ''}`}
              >
                <th scope="row" className={`${cell} text-left font-normal`}>
                  {r.pct}% ({formatMoney(money(r.down), true)})
                </th>
                {r.error ? (
                  <td colSpan={5} className={`${cell} text-muted`}>
                    Not available
                  </td>
                ) : (
                  <>
                    <td className={cell}>
                      {formatMoney(r.result.summary.principalBorrowed, true)}
                    </td>
                    <td className={cell}>{formatMoney(r.housing.firstMonth.total)}</td>
                    <td className={cell}>{formatMoney(r.housing.pmi.monthly)}</td>
                    <td className={cell}>{formatMoney(r.housing.pmi.total)}</td>
                    <td className={cell}>{formatMoney(r.result.summary.totalInterest)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Interest focus: where the interest goes and how front-loaded it is. */
export function InterestPanel({ result }: { result: LoanResult }) {
  const s = result.summary;
  const rows = result.schedule;
  const freq = FREQUENCIES[result.input.frequency];
  const within = (years: number) =>
    money(
      rows
        .filter((r) => r.paymentNumber !== null && r.paymentNumber <= years * freq.periodsPerYear)
        .reduce((a, r) => a.plus(r.interest), d(0)),
    );
  const firstYear = within(1);
  const fiveYears = within(5);
  const borrowed = d(s.principalBorrowed).plus(result.input.financedFees);
  const share = d(s.totalPayments).isZero()
    ? '0'
    : d(s.totalInterest).div(s.totalPayments).times(100).toFixed(1);
  return (
    <section className={card} aria-labelledby="interest-heading" data-testid="interest-panel">
      <h2 id="interest-heading" className="text-title-3-semibold text-text-primary">
        Interest on this loan
      </h2>
      <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          label="Total interest"
          value={formatMoney(s.totalInterest)}
          note={`${borrowed.isZero() ? '0' : d(s.totalInterest).div(borrowed).times(100).toFixed(1)}% of the amount borrowed`}
        />
        <Stat label="Interest share of payments" value={`${share}%`} note="Of everything you pay" />
        <Stat label="Interest in the first year" value={formatMoney(firstYear)} />
        <Stat label="Interest in the first 5 years" value={formatMoney(fiveYears)} />
        <Stat label="First payment's interest" value={formatMoney(rows[0]?.interest ?? '0')} />
        <Stat
          label="Average interest per payment"
          value={formatMoney(money(d(s.totalInterest).div(Math.max(1, s.numberOfPayments))))}
        />
      </dl>
      <p className="mt-3 text-sm text-muted">
        Interest is charged on the balance, so early payments are mostly interest. The yearly totals
        are in the schedule below (choose By year).
      </p>
    </section>
  );
}

const FREQUENCY_ROWS: {
  key: Frequency | 'accelerated-biweekly' | 'accelerated-weekly';
  label: string;
}[] = [
  { key: 'monthly', label: 'Monthly' },
  { key: 'semimonthly', label: 'Twice a month' },
  { key: 'biweekly', label: 'Every two weeks' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'accelerated-biweekly', label: 'Accelerated biweekly (half the monthly payment)' },
  { key: 'accelerated-weekly', label: 'Accelerated weekly (a quarter of the monthly payment)' },
];

/** The same loan paid on each schedule, so the effect of frequency is visible. */
export function FrequencyTable({ form }: { form: FormState }) {
  const rows = useMemo(() => {
    const monthly = calculateLoan(
      toEngineInput({ ...form, frequency: 'monthly', strategy: 'none' }, false),
    );
    return FREQUENCY_ROWS.map((row) => {
      let out;
      if (row.key === 'accelerated-biweekly' || row.key === 'accelerated-weekly') {
        if (!monthly.ok) return { ...row, result: null };
        const div = row.key === 'accelerated-biweekly' ? 2 : 4;
        const frequency = row.key === 'accelerated-biweekly' ? 'biweekly' : 'weekly';
        out = calculateLoan({
          ...toEngineInput(
            { ...form, strategy: 'none', ...withFirstPaymentKept(form, { frequency }) },
            false,
          ),
          frequency,
          paymentOverride: money(
            roundMoney(d(monthly.result.summary.regularPayment).div(div), 'up'),
          ),
        });
      } else
        out = calculateLoan(
          toEngineInput(
            { ...form, strategy: 'none', ...withFirstPaymentKept(form, { frequency: row.key }) },
            false,
          ),
        );
      return { ...row, result: out.ok && out.result.valid ? out.result : null };
    });
  }, [form]);
  return (
    <section className={card} aria-labelledby="freq-heading">
      <h2 id="freq-heading" className="text-title-3-semibold text-text-primary">
        Payment frequency compared
      </h2>
      <p className="mt-1 text-sm text-muted">
        Paying more often barely changes the cost by itself. The accelerated schedules save money
        because they add up to one extra monthly payment a year.
      </p>
      <div
        className="relative mt-3 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Payment frequency compared, scrollable"
      >
        <table
          className="w-full min-w-[40rem] border-collapse text-right text-sm"
          data-testid="frequency-table"
        >
          <caption className="sr-only">The same loan on each payment schedule</caption>
          <thead className="text-xs text-muted">
            <tr>
              <th scope="col" className={`${th} text-left`}>
                Schedule
              </th>
              <th scope="col" className={th}>
                Payment
              </th>
              <th scope="col" className={th}>
                Paid per year
              </th>
              <th scope="col" className={th}>
                Total interest
              </th>
              <th scope="col" className={th}>
                Paid off
              </th>
            </tr>
          </thead>
          <tbody className="num">
            {rows.map((r) => {
              const s = r.result?.summary;
              const ppy = r.result ? FREQUENCIES[r.result.input.frequency].periodsPerYear : 0;
              return (
                <tr key={r.key} className="border-t border-border-button-default">
                  <th scope="row" className={`${cell} text-left font-normal font-sans`}>
                    {r.label}
                  </th>
                  {s ? (
                    <>
                      <td className={cell}>{formatMoney(s.regularPayment)}</td>
                      <td className={cell}>{formatMoney(money(d(s.regularPayment).times(ppy)))}</td>
                      <td className={cell}>{formatMoney(s.totalInterest)}</td>
                      <td className={cell}>{formatDate(s.payoffDate)}</td>
                    </>
                  ) : (
                    <td colSpan={4} className={`${cell} text-muted`}>
                      Not available for this loan
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function TargetEditor({ form, errors, onChange }: EditorProps) {
  return (
    <Section
      id="target"
      title="Your goal"
      intro="Pick the date you want to be debt-free. We find the smallest extra amount to add to every payment."
    >
      <DateInput
        label="Pay off by"
        value={form.targetDate}
        onChange={(targetDate) => onChange({ targetDate })}
        error={errors.targetDate}
      />
    </Section>
  );
}

/** The extra payment that reaches the target date, found with the engine itself. */
export function TargetResult({ form }: { form: FormState }) {
  const outcome = useMemo(
    () =>
      form.targetDate
        ? extraForTargetDate(
            toEngineInput({ ...form, recurring: [], lumpSums: [], strategy: 'none' }, false),
            form.targetDate,
          )
        : null,
    [form],
  );
  if (!outcome)
    return (
      <p className="rounded-3xl border border-dashed border-border-button-default p-5 text-sm text-muted">
        Choose a payoff date to see the extra payment you need.
      </p>
    );
  if (!outcome.ok)
    return (
      <p
        role="status"
        className="rounded-3xl border border-error bg-error/5 p-5 text-sm text-error-ink"
      >
        {outcome.errors.map((e) => e.message).join('. ')}
      </p>
    );
  const s = outcome.result.summary;
  const per = FREQUENCIES[outcome.result.input.frequency].label.toLowerCase();
  const applied = {
    ...form,
    recurring: [
      {
        amount: outcome.extra,
        frequency: 'per-payment' as const,
        startDate: form.firstPaymentDate,
        endDate: '',
        increaseKind: 'none' as const,
        increaseValue: '0',
      },
    ],
    lumpSums: [],
    strategy: 'none' as const,
  };
  return (
    <section className={card} aria-labelledby="target-heading" data-testid="target-result">
      <h2 id="target-heading" className="text-title-3-semibold text-text-primary">
        To pay off by {formatDate(form.targetDate)}
      </h2>
      {outcome.alreadyMet ? (
        <p className="mt-2 text-sm">
          The loan is already paid off by then, on {formatDate(outcome.baseline.summary.payoffDate)}
          . No extra payment is needed.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm">Add this to every {per} payment:</p>
          <p className="num mt-1 text-3xl font-medium" data-testid="target-extra">
            {formatMoney(outcome.extra)}
          </p>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="New payment"
              value={formatMoney(money(d(s.regularPayment).plus(outcome.extra)))}
            />
            <Stat
              label="Paid off"
              value={formatDate(s.payoffDate)}
              note={`${formatDuration(s.numberOfPayments, FREQUENCIES[outcome.result.input.frequency].periodsPerYear)} instead of ${formatDuration(outcome.baseline.summary.numberOfPayments, FREQUENCIES[outcome.result.input.frequency].periodsPerYear)}`}
            />
            <Stat
              label="Interest saved"
              value={formatMoney(
                money(d(outcome.baseline.summary.totalInterest).minus(s.totalInterest)),
              )}
            />
          </dl>
          <p className="mt-3 text-sm">
            <Link
              href={`/extra-payment-calculator/?${formToSearch(applied)}`}
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              Open this plan in the extra payment calculator
            </Link>
          </p>
        </>
      )}
    </section>
  );
}

export function AprNote({ result }: { result: LoanResult }) {
  const s = result.summary;
  const gap = s.aprPercent ? d(s.aprPercent).minus(s.noteRatePercent) : null;
  return (
    <p
      className="rounded-2xl border border-border-button-default bg-background p-4 text-sm"
      data-testid="apr-note"
    >
      {gap && gap.gt(0) ? (
        <>
          Fees put your APR <strong className="num">{gap.toFixed(3)} percentage points</strong>{' '}
          above the {formatPercent(s.noteRatePercent)} note rate.{' '}
        </>
      ) : (
        <>With no fees, the APR equals the {formatPercent(s.noteRatePercent)} note rate. </>
      )}
      Two offers with the same note rate can have different APRs because of their fees, so compare
      APRs between offers. Enter fees paid at closing and fees added to the loan under Fees and
      balloon.
    </p>
  );
}
