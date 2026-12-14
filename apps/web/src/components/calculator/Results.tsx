'use client';

import { PaymentChangeNote } from '@/components/advanced/AdvancedResults';
import { balanceAfterPayment, FREQUENCIES, type LoanResult } from '@acp/engine';
import { useId, useState } from 'react';
import { formatDate, formatDuration, formatMoney, formatPercent } from '@/lib/format';
import {
  RiArrowDownSLine,
  RiCalculatorLine,
  RiCheckboxCircleFill,
  RiCloseCircleFill,
  RiErrorWarningLine,
  RiPercentLine,
  RiPieChart2Line,
  RiScales3Line,
  RiShieldCheckLine,
} from '@remixicon/react';
import { BoardCardTitle, boardCard as card } from './BoardFields';

/** Stat tile in BoardUI's style, for the calculator's own panels (pilot). */
function BoardStat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-border-button-default bg-background-primary-default p-4">
      <dt className="text-caption-1-medium text-text-secondary">{label}</dt>
      <dd className="num mt-1 text-title-3-semibold text-text-primary">{value}</dd>
      {note ? <dd className="mt-0.5 text-caption-1-medium text-text-secondary">{note}</dd> : null}
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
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
      className="rounded-3xl bg-accent-800 p-6 text-white"
      aria-labelledby="payment-heading"
      aria-live="polite"
    >
      <h2 id="payment-heading" className="text-body-medium text-white/90">
        {freq.label} payment (principal and interest)
      </h2>
      <p className="num mt-1 text-4xl font-semibold" data-testid="regular-payment">
        {formatMoney(s.paymentChanges.length > 1 ? s.initialPayment : s.regularPayment)}
      </p>
      <p className="mt-2 text-body-regular text-white/90">
        {s.numberOfPayments} payments over {formatDuration(s.numberOfPayments, freq.periodsPerYear)}
        , paid off <span data-testid="payoff-date">{formatDate(s.payoffDate)}</span>.
      </p>
      <PaymentChangeNote result={result} />
    </section>
  );
}

export function SummaryGrid({ result }: { result: LoanResult }) {
  const s = result.summary;
  const hasBalloon = Number(s.balloonAmount) > 0;
  return (
    <section className={card} aria-labelledby="summary-heading">
      <BoardCardTitle id="summary-heading" icon={RiCalculatorLine} className="mb-3">
        Loan totals
      </BoardCardTitle>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <BoardStat
          label="Amount borrowed"
          value={formatMoney(s.principalBorrowed)}
          note={Number(s.downPayment) > 0 ? `After ${formatMoney(s.downPayment)} down` : undefined}
        />
        <BoardStat label="Total interest" value={formatMoney(s.totalInterest)} />
        <BoardStat
          label="Total fees"
          value={formatMoney(s.totalFees)}
          note={`${formatMoney(s.originationFees)} at closing, ${formatMoney(s.financedFees)} financed`}
        />
        <BoardStat label="Total of payments" value={formatMoney(s.totalPayments)} />
        <BoardStat
          label="Total loan cost"
          value={formatMoney(s.totalLoanCost)}
          note="Payments plus fees paid at closing"
        />
        <BoardStat
          label="Cost including down payment"
          value={formatMoney(s.totalCostWithDownPayment)}
        />
        <BoardStat label="Number of payments" value={String(s.numberOfPayments)} />
        <BoardStat label="Payoff date" value={formatDate(s.payoffDate)} />
        <BoardStat
          label={hasBalloon ? 'Final payment with balloon' : 'Final payment'}
          value={formatMoney(s.finalPayment.payment)}
          note={
            hasBalloon
              ? `Includes ${formatMoney(s.balloonAmount)} balloon`
              : 'Adjusted so the balance ends at $0.00'
          }
        />
        {Number(s.capitalizedInterest) > 0 ? (
          <BoardStat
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
      <BoardCardTitle id="rates-heading" icon={RiPercentLine} className="mb-2">
        Note rate and APR
      </BoardCardTitle>
      <p className="mb-3 text-sm text-muted">
        The note rate sets your interest charges. The APR also counts fees, so it shows the yearly
        cost of credit.
      </p>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <BoardStat label="Note rate" value={formatPercent(s.noteRatePercent)} />
        <BoardStat
          label="Computed APR"
          value={formatPercent(s.aprPercent)}
          note="Regulation Z, Appendix J method"
        />
        <BoardStat
          label="APR you entered"
          value={s.statedAprPercent ? formatPercent(s.statedAprPercent) : 'Not entered'}
        />
      </dl>
      <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BoardStat
          label="Amount financed"
          value={formatMoney(s.amountFinanced)}
          note="Amount borrowed minus fees paid at closing"
        />
        <BoardStat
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
      <BoardCardTitle id="first-heading" icon={RiPieChart2Line} className="mb-2">
        First payment, {formatDate(f.date)}
      </BoardCardTitle>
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
      <BoardCardTitle id={`${id}-h`} icon={RiScales3Line} className="mb-3">
        Remaining balance
      </BoardCardTitle>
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
      <BoardCardTitle id="method-heading" icon={RiShieldCheckLine} className="mb-2">
        How this was calculated
      </BoardCardTitle>
      <p className="text-sm">
        <strong>{m.label}.</strong> {m.description}
      </p>
      {m.warnings.length ? (
        <ul className="mt-3 space-y-1 rounded-lg border border-warning bg-warning/15 p-3 text-sm text-warning-ink">
          {m.warnings.map((w) => (
            <li key={w} className="flex gap-2">
              <RiErrorWarningLine className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{w}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
        {m.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <details className="group mt-3 text-sm">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-success-ink [&::-webkit-details-marker]:hidden">
          {passed === result.invariants.length ? (
            <RiCheckboxCircleFill className="size-4 shrink-0" aria-hidden />
          ) : (
            <RiErrorWarningLine className="size-4 shrink-0" aria-hidden />
          )}
          <span data-testid="accuracy-summary">
            {passed} of {result.invariants.length} accuracy checks passed
          </span>
          <RiArrowDownSLine
            className="size-4 shrink-0 transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <ul className="mt-2 space-y-1">
          {result.invariants.map((c) => (
            <li
              key={c.id}
              className={c.passed ? 'flex gap-1.5 text-ink' : 'flex gap-1.5 text-error-ink'}
            >
              {c.passed ? (
                <RiCheckboxCircleFill
                  className="mt-0.5 size-4 shrink-0 text-success-ink"
                  aria-hidden
                />
              ) : (
                <RiCloseCircleFill className="mt-0.5 size-4 shrink-0" aria-hidden />
              )}
              <span>
                {c.passed ? 'Passed' : 'Failed'}: {c.description}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
