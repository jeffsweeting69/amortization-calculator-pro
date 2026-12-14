import type { LoanComparison } from '@acp/engine';
import { formatDate, formatMoney } from '@/lib/format';

function timeSaved(c: LoanComparison): string {
  const { months, days } = c.timeSaved;
  const sign = months < 0 || days < 0 ? -1 : 1;
  const m = Math.abs(months);
  const y = Math.floor(m / 12);
  const parts = [
    y ? `${y} year${y === 1 ? '' : 's'}` : '',
    m % 12 ? `${m % 12} month${m % 12 === 1 ? '' : 's'}` : '',
    !y && Math.abs(days) ? `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'}` : '',
  ].filter(Boolean);
  const text = parts.join(' ') || 'No change';
  return sign < 0 ? `${text} longer` : text;
}

/** Original loan against the loan with extra payments or a faster schedule. */
export function ComparisonPanel({ comparison: c }: { comparison: LoanComparison }) {
  const rows: [string, string, string][] = [
    ['Payoff date', formatDate(c.originalPayoffDate), formatDate(c.newPayoffDate)],
    ['Number of payments', String(c.originalNumberOfPayments), String(c.newNumberOfPayments)],
    ['Total interest', formatMoney(c.originalTotalInterest), formatMoney(c.newTotalInterest)],
    ['Total loan cost', formatMoney(c.originalLoanCost), formatMoney(c.newLoanCost)],
  ];
  const saved = Number(c.interestSaved) >= 0;
  return (
    <section
      className="rounded-3xl border border-primary/30 bg-background-primary-default p-5"
      aria-labelledby="comparison-heading"
      data-testid="comparison"
    >
      <h2 id="comparison-heading" className="text-title-3-semibold text-text-primary">
        What your extra payments do
      </h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-primary/5 p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            {saved ? 'Interest saved' : 'Extra interest'}
          </dt>
          <dd
            className="num mt-1 font-heading text-2xl font-semibold text-primary"
            data-testid="interest-saved"
          >
            {formatMoney(saved ? c.interestSaved : String(-Number(c.interestSaved)))}
          </dd>
        </div>
        <div className="rounded-2xl bg-primary/5 p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            Paid off sooner by
          </dt>
          <dd
            className="mt-1 font-heading text-2xl font-semibold text-primary"
            data-testid="time-saved"
          >
            {timeSaved(c)}
          </dd>
        </div>
        <div className="rounded-2xl bg-primary/5 p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            Payments eliminated
          </dt>
          <dd
            className="num mt-1 font-heading text-2xl font-semibold text-primary"
            data-testid="payments-eliminated"
          >
            {c.paymentsEliminated}
          </dd>
        </div>
      </dl>
      <table className="mt-4 w-full border-collapse text-sm">
        <caption className="sr-only">Loan as written compared with your changes</caption>
        <thead>
          <tr className="text-left text-xs text-muted">
            <th scope="col" className="py-1.5 font-medium">
              <span className="sr-only">Measure</span>
            </th>
            <th scope="col" className="py-1.5 text-right font-medium">
              As written
            </th>
            <th scope="col" className="py-1.5 text-right font-medium">
              With your changes
            </th>
          </tr>
        </thead>
        <tbody className="num">
          {rows.map(([label, a, b]) => (
            <tr key={label} className="border-t border-border-button-default">
              <th scope="row" className="py-1.5 text-left font-normal text-muted">
                {label}
              </th>
              <td className="py-1.5 text-right">{a}</td>
              <td className="py-1.5 text-right font-medium">{b}</td>
            </tr>
          ))}
          {Number(c.totalExtraPayments) > 0 ? (
            <tr className="border-t border-border-button-default">
              <th scope="row" className="py-1.5 text-left font-normal text-muted">
                Extra principal you pay
              </th>
              <td className="py-1.5 text-right">{formatMoney('0')}</td>
              <td className="py-1.5 text-right font-medium">{formatMoney(c.totalExtraPayments)}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted">
        Total loan cost includes fees paid at closing. Savings assume every payment is made on time
        and the rate does not change.
      </p>
    </section>
  );
}
