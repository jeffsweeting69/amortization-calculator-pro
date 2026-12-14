'use client';

import { EVENT_TEXT, FREQUENCIES, type LoanResult } from '@acp/engine';
import Link from 'next/link';
import { highestPayment, type ScenarioColumn } from '@/lib/advanced';
import { formatDate, formatMoney, formatPercent } from '@/lib/format';

const card = 'rounded-3xl border border-border-button-default bg-background-primary-default p-5';
const cell = 'px-2 py-1.5';

/** Every point where the payment changes, and why. */
export function PaymentChangesTable({ result }: { result: LoanResult }) {
  const changes = result.summary.paymentChanges;
  if (changes.length <= 1) return null;
  return (
    <section className={card} aria-labelledby="changes-heading">
      <h2 id="changes-heading" className="text-title-3-semibold text-text-primary">
        When your payment changes
      </h2>
      <p className="mt-1 text-sm text-muted">
        The scheduled payment changes {changes.length - 1} time{changes.length === 2 ? '' : 's'}.
        The final payment may differ slightly so the balance ends at exactly $0.00.
      </p>
      <div className="mt-3 max-h-80 overflow-auto rounded-2xl border border-border-button-default" tabIndex={0}>
        <table className="w-full border-collapse text-right text-sm" data-testid="payment-changes">
          <caption className="sr-only">Payment changes</caption>
          <thead className="sticky top-0 bg-background text-xs text-muted">
            <tr>
              <th scope="col" className={`${cell} text-left font-medium`}>
                From payment
              </th>
              <th scope="col" className={`${cell} text-left font-medium`}>
                Date
              </th>
              <th scope="col" className={`${cell} font-medium`}>
                Rate
              </th>
              <th scope="col" className={`${cell} font-medium`}>
                Payment
              </th>
              <th scope="col" className={`${cell} text-left font-medium`}>
                Why
              </th>
            </tr>
          </thead>
          <tbody>
            {changes.map((c) => (
              <tr key={c.paymentNumber} className="border-t border-border-button-default">
                <th scope="row" className={`${cell} num text-left font-normal`}>
                  {c.paymentNumber}
                </th>
                <td className={`${cell} text-left whitespace-nowrap`}>{formatDate(c.date)}</td>
                <td className={`${cell} num`}>{formatPercent(c.ratePercent)}</td>
                <td className={`${cell} num font-medium`}>{formatMoney(c.payment)}</td>
                <td className={`${cell} text-left`}>
                  {c.events.length
                    ? c.events.map((e) => EVENT_TEXT[e]).join('; ')
                    : 'first payment'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** ARM adjustments with the index, the fully indexed rate, the caps and the rate that applied. */
export function ArmAdjustmentsTable({ result }: { result: LoanResult }) {
  const adj = result.summary.armAdjustments;
  if (!adj.length) return null;
  return (
    <section className={card} aria-labelledby="arm-heading">
      <h2 id="arm-heading" className="text-title-3-semibold text-text-primary">
        Rate adjustments
      </h2>
      <p className="mt-1 text-sm text-muted">
        Each new rate is the index plus the margin, rounded, then held within the caps. Your rate
        ranges from {formatPercent(result.summary.lowestRatePercent)} to{' '}
        {formatPercent(result.summary.highestRatePercent)}.
      </p>
      <div className="mt-3 max-h-80 overflow-auto rounded-2xl border border-border-button-default" tabIndex={0}>
        <table className="w-full border-collapse text-right text-sm" data-testid="arm-adjustments">
          <caption className="sr-only">ARM rate adjustments</caption>
          <thead className="sticky top-0 bg-background text-xs text-muted">
            <tr>
              <th scope="col" className={`${cell} text-left font-medium`}>
                Date
              </th>
              <th scope="col" className={`${cell} font-medium`}>
                Index
              </th>
              <th scope="col" className={`${cell} font-medium`}>
                Index + margin
              </th>
              <th scope="col" className={`${cell} font-medium`}>
                Allowed range
              </th>
              <th scope="col" className={`${cell} font-medium`}>
                New rate
              </th>
            </tr>
          </thead>
          <tbody className="num">
            {adj.map((a) => (
              <tr key={a.paymentNumber} className="border-t border-border-button-default">
                <th scope="row" className={`${cell} text-left font-normal whitespace-nowrap`}>
                  {formatDate(a.date)}
                </th>
                <td className={cell}>{formatPercent(a.indexPercent)}</td>
                <td className={cell}>{formatPercent(a.fullyIndexedPercent)}</td>
                <td className={cell}>
                  {formatPercent(a.lowPercent)} to {formatPercent(a.highPercent)}
                </td>
                <td className={`${cell} font-medium`}>{formatPercent(a.ratePercent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Side-by-side scenarios for an advanced calculator. Each column is a separate, checked engine run. */
export function ScenarioTable({ columns, title }: { columns: ScenarioColumn[]; title: string }) {
  const results = columns.map((c) =>
    c.outcome.ok && c.outcome.result.valid ? c.outcome.result : null,
  );
  const row = (label: string, pick: (r: LoanResult) => string) => (
    <tr className="border-t border-border-button-default">
      <th scope="row" className={`${cell} text-left font-normal text-muted`}>
        {label}
      </th>
      {results.map((r, i) => (
        <td key={i} className={`${cell} num ${columns[i]!.isYours ? 'font-medium' : ''}`}>
          {r ? pick(r) : 'Not available'}
        </td>
      ))}
    </tr>
  );
  return (
    <section className={card} aria-labelledby="scenario-heading">
      <h2 id="scenario-heading" className="text-title-3-semibold text-text-primary">
        {title}
      </h2>
      <div
        className="relative mt-3 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label={`${title}, scrollable`}
      >
        <table
          className="w-full min-w-[32rem] border-collapse text-right text-sm"
          data-testid="scenario-table"
        >
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <td />
              {columns.map((c) => (
                <th
                  key={c.label}
                  scope="col"
                  className={`${cell} align-bottom ${c.isYours ? 'text-primary' : ''}`}
                >
                  <span className="block font-semibold">{c.label}</span>
                  <span className="block text-xs font-normal text-muted">{c.note}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {row('First payment', (r) => formatMoney(r.summary.initialPayment))}
            {row('Highest payment', (r) => formatMoney(highestPayment(r)))}
            {row('Payment after the last change', (r) =>
              formatMoney(r.summary.paymentChanges.at(-1)?.payment ?? r.summary.regularPayment),
            )}
            {row('Final payment', (r) => formatMoney(r.summary.finalPayment.payment))}
            {row('Total interest', (r) => formatMoney(r.summary.totalInterest))}
            {row('Total of payments', (r) => formatMoney(r.summary.totalPayments))}
            {row('Highest balance', (r) => formatMoney(r.summary.maxBalance))}
            {row('Payoff date', (r) => formatDate(r.summary.payoffDate))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Shown on pages without the editor for a structure the loan uses, so nothing is hidden. */
export function StructuresNotice({ labels, search }: { labels: string[]; search: string }) {
  if (!labels.length) return null;
  return (
    <p
      role="note"
      className="rounded-2xl border border-border-button-default bg-background p-4 text-sm"
      data-testid="structures-notice"
    >
      This loan also includes: <strong>{labels.join(', ')}</strong>. Results on this page include
      them. To change them, use the{' '}
      <Link
        href={`/calculators/?${search}`}
        className="text-primary underline-offset-2 hover:underline"
      >
        advanced calculators
      </Link>
      .
    </p>
  );
}

/** Extra lines for the payment hero when the payment changes over the life of the loan. */
export function PaymentChangeNote({ result }: { result: LoanResult }) {
  const s = result.summary;
  if (s.paymentChanges.length <= 1) return null;
  const amounts = s.paymentChanges.map((c) => Number(c.payment));
  const low = s.paymentChanges[amounts.indexOf(Math.min(...amounts))]!.payment;
  const high = highestPayment(result);
  const per = FREQUENCIES[result.input.frequency].label.toLowerCase();
  const times = s.paymentChanges.length - 1;
  return (
    <p className="mt-2 text-sm text-white/90" data-testid="payment-change-note">
      This is your first {per} payment. It changes {times} time{times === 1 ? '' : 's'}, and ranges
      from <span className="num font-medium text-white">{formatMoney(low)}</span> to{' '}
      <span className="num font-medium text-white">{formatMoney(high)}</span>.
    </p>
  );
}
