'use client';

import { balanceAfterPayment, FREQUENCIES, type LoanResult } from '@acp/engine';
import { useId, useState } from 'react';
import { formatDate, formatDuration, formatMoney, formatPercent } from '@/lib/format';

const card = 'rounded-xl border border-border bg-surface p-5 shadow-xs';

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="num mt-1 text-lg font-medium text-ink">{value}</dd>
      {note ? <dd className="mt-0.5 text-xs text-muted">{note}</dd> : null}
    </div>
  );
}

export function PaymentHero({ result }: { result: LoanResult }) {
  const s = result.summary;
  const freq = FREQUENCIES[result.input.frequency];
  return (
    <section
      className="rounded-xl bg-primary p-6 text-white shadow-sm"
      aria-labelledby="payment-heading"
      aria-live="polite"
    >
      <h2 id="payment-heading" className="text-sm font-medium text-white/85">
        {freq.label} payment (principal and interest)
      </h2>
      <p className="num mt-1 text-4xl font-medium" data-testid="regular-payment">
        {formatMoney(s.regularPayment)}
      </p>
      <p className="mt-2 text-sm text-white/85">
        {s.numberOfPayments} payments over {formatDuration(s.numberOfPayments, freq.periodsPerYear)}
        , paid off <span data-testid="payoff-date">{formatDate(s.payoffDate)}</span>.
      </p>
    </section>
  );
}

export function SummaryGrid({ result }: { result: LoanResult }) {
  const s = result.summary;
  const hasBalloon = Number(s.balloonAmount) > 0;
  return (
    <section className={card} aria-labelledby="summary-heading">
      <h2 id="summary-heading" className="mb-3 text-base font-semibold">
        Loan totals
      </h2>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          label="Amount borrowed"
          value={formatMoney(s.principalBorrowed)}
          note={Number(s.downPayment) > 0 ? `After ${formatMoney(s.downPayment)} down` : undefined}
        />
        <Stat label="Total interest" value={formatMoney(s.totalInterest)} />
        <Stat
          label="Total fees"
          value={formatMoney(s.totalFees)}
          note={`${formatMoney(s.originationFees)} at closing, ${formatMoney(s.financedFees)} financed`}
        />
        <Stat label="Total of payments" value={formatMoney(s.totalPayments)} />
        <Stat
          label="Total loan cost"
          value={formatMoney(s.totalLoanCost)}
          note="Payments plus fees paid at closing"
        />
        <Stat label="Cost including down payment" value={formatMoney(s.totalCostWithDownPayment)} />
        <Stat label="Number of payments" value={String(s.numberOfPayments)} />
        <Stat label="Payoff date" value={formatDate(s.payoffDate)} />
        <Stat
          label={hasBalloon ? 'Final payment with balloon' : 'Final payment'}
          value={formatMoney(s.finalPayment.payment)}
          note={
            hasBalloon
              ? `Includes ${formatMoney(s.balloonAmount)} balloon`
              : 'Adjusted so the balance ends at $0.00'
          }
        />
        {Number(s.capitalizedInterest) > 0 ? (
          <Stat
            label="Grace-period interest"
            value={formatMoney(s.capitalizedInterest)}
            note="Added to the balance"
          />
        ) : null}
      </dl>
    </section>
  );
}

export function RateComparison({ result }: { result: LoanResult }) {
  const s = result.summary;
  return (
    <section className={card} aria-labelledby="rates-heading">
      <h2 id="rates-heading" className="mb-1 text-base font-semibold">
        Note rate and APR
      </h2>
      <p className="mb-3 text-sm text-muted">
        The note rate sets your interest charges. The APR also counts fees, so it shows the yearly
        cost of credit.
      </p>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Note rate" value={formatPercent(s.noteRatePercent)} />
        <Stat
          label="Computed APR"
          value={formatPercent(s.aprPercent)}
          note="Regulation Z, Appendix J method"
        />
        <Stat
          label="APR you entered"
          value={s.statedAprPercent ? formatPercent(s.statedAprPercent) : 'Not entered'}
        />
      </dl>
      <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Stat
          label="Amount financed"
          value={formatMoney(s.amountFinanced)}
          note="Amount borrowed minus fees paid at closing"
        />
        <Stat
          label="Finance charge"
          value={formatMoney(s.financeCharge)}
          note="Interest plus all fees"
        />
      </dl>
    </section>
  );
}

export function FirstPaymentBreakdown({ result }: { result: LoanResult }) {
  const f = result.summary.firstPayment;
  const total = Number(f.payment) || 1;
  const principalPct = Math.max(0, Math.min(100, (Number(f.principal) / total) * 100));
  return (
    <section className={card} aria-labelledby="first-heading">
      <h2 id="first-heading" className="mb-1 text-base font-semibold">
        First payment, {formatDate(f.date)}
      </h2>
      <p className="mb-3 text-sm text-muted">
        Early payments are mostly interest because interest is charged on the full balance.
      </p>
      <div className="flex h-4 overflow-hidden rounded-full bg-background" aria-hidden>
        <div className="bg-primary" style={{ width: `${principalPct}%` }} />
        <div className="bg-warning" style={{ width: `${100 - principalPct}%` }} />
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="flex items-center gap-1.5 text-muted">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-primary" aria-hidden />{' '}
            Principal
          </dt>
          <dd className="num font-medium" data-testid="first-principal">
            {formatMoney(f.principal)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-muted">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-warning" aria-hidden /> Interest
          </dt>
          <dd className="num font-medium" data-testid="first-interest">
            {formatMoney(f.interest)}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Total</dt>
          <dd className="num font-medium">{formatMoney(f.payment)}</dd>
        </div>
      </dl>
    </section>
  );
}

export function BalanceLookup({ result }: { result: LoanResult }) {
  const id = useId();
  const max = result.summary.numberOfPayments;
  const [n, setN] = useState(Math.min(12, max));
  const clamped = Math.min(Math.max(0, n), max);
  const row = clamped > 0 ? result.schedule[clamped - 1] : undefined;
  return (
    <section className={card} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="mb-3 text-base font-semibold">
        Remaining balance
      </h2>
      <label htmlFor={id} className="text-sm font-medium">
        After payment number <span className="num">{clamped}</span> of {max}
        {row ? <span className="text-muted"> ({formatDate(row.date)})</span> : null}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        value={clamped}
        onChange={(e) => setN(Number(e.target.value))}
        className="mt-2 w-full accent-primary"
      />
      <p className="num mt-2 text-2xl font-medium" data-testid="remaining-balance">
        {formatMoney(balanceAfterPayment(result, clamped))}
      </p>
      {row ? (
        <p className="text-sm text-muted">
          Interest paid so far <span className="num">{formatMoney(row.cumulativeInterest)}</span>,
          principal paid <span className="num">{formatMoney(row.cumulativePrincipal)}</span>.
        </p>
      ) : null}
    </section>
  );
}

export function Methodology({ result }: { result: LoanResult }) {
  const m = result.methodology;
  const passed = result.invariants.filter((c) => c.passed).length;
  return (
    <section className={card} aria-labelledby="method-heading">
      <h2 id="method-heading" className="mb-1 text-base font-semibold">
        How this was calculated
      </h2>
      <p className="text-sm">
        <strong>{m.label}.</strong> {m.description}
      </p>
      {m.warnings.length ? (
        <ul className="mt-3 space-y-1 rounded-lg border border-warning bg-warning/15 p-3 text-sm text-warning-ink">
          {m.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
        {m.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <details className="mt-3 text-sm">
        <summary
          className="cursor-pointer font-medium text-success-ink"
          data-testid="accuracy-summary"
        >
          {passed} of {result.invariants.length} accuracy checks passed
        </summary>
        <ul className="mt-2 space-y-1">
          {result.invariants.map((c) => (
            <li key={c.id} className={c.passed ? 'text-ink' : 'text-error-ink'}>
              {c.passed ? 'Passed' : 'Failed'}: {c.description}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function ScheduleTable({ result }: { result: LoanResult }) {
  const rows = result.schedule;
  return (
    <details className={card}>
      <summary className="cursor-pointer text-base font-semibold">
        Full payment schedule ({rows.length} payments)
      </summary>
      <p className="mt-2 text-sm text-muted">
        Every payment is listed; nothing is truncated. Sorting, filtering and exports arrive in the
        next phase.
      </p>
      <div className="mt-3 max-h-[32rem] overflow-auto rounded-lg border border-border">
        <table className="w-full min-w-[56rem] border-collapse text-right text-xs">
          <caption className="sr-only">Amortization schedule</caption>
          <thead className="sticky top-0 bg-background text-muted">
            <tr>
              {[
                'No.',
                'Date',
                'Beginning balance',
                'Scheduled payment',
                'Additional',
                'Total payment',
                'Interest',
                'Principal',
                'Fees',
                'Ending balance',
                'Cumulative interest',
                'Cumulative principal',
              ].map((h) => (
                <th key={h} scope="col" className="px-2 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="num">
            {rows.map((r) => (
              <tr
                key={r.number}
                className={`border-t border-border ${r.isFinal ? 'bg-secondary/10 font-medium' : ''}`}
              >
                <td className="px-2 py-1.5">{r.number}</td>
                <td className="px-2 py-1.5 whitespace-nowrap">{r.date}</td>
                <td className="px-2 py-1.5">{formatMoney(r.beginningBalance)}</td>
                <td className="px-2 py-1.5">{formatMoney(r.scheduledPayment)}</td>
                <td className="px-2 py-1.5">{formatMoney(r.additionalPayment)}</td>
                <td className="px-2 py-1.5">{formatMoney(r.totalPayment)}</td>
                <td className="px-2 py-1.5">{formatMoney(r.interest)}</td>
                <td className="px-2 py-1.5">{formatMoney(r.principal)}</td>
                <td className="px-2 py-1.5">{formatMoney(r.fees)}</td>
                <td className="px-2 py-1.5">{formatMoney(r.endingBalance)}</td>
                <td className="px-2 py-1.5">{formatMoney(r.cumulativeInterest)}</td>
                <td className="px-2 py-1.5">{formatMoney(r.cumulativePrincipal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
