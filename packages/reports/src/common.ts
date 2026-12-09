import {
  EVENT_TEXT,
  FREQUENCIES,
  compareResults,
  d,
  type LoanComparison,
  type LoanResult,
} from '@acp/engine';

/** Extra inputs a report can include beyond the main loan. */
export interface ReportOptions {
  /** When the report is generated (ISO date-time). Passed in so output is reproducible. */
  generatedAt: string;
  /** Loan without changes, when the main result has extra payments or a new strategy. */
  original?: LoanResult;
  /** Named scenarios for the scenario comparison sheet. */
  scenarios?: { name: string; result: LoanResult }[];
}

export const ESTIMATE_NOTICE =
  "Modeled estimate, not lender data. Your lender's disclosures and statements are the official figures.";

export const SCHEDULE_COLUMNS = [
  'Payment number',
  'Payment date',
  'Beginning balance',
  'Scheduled payment',
  'Additional payment',
  'Total payment',
  'Interest',
  'Principal',
  'Fees',
  'Ending balance',
  'Cumulative interest',
  'Cumulative principal',
] as const;

/**
 * Columns added only when the loan uses them, so plain loans keep the classic layout: the rate
 * (when it changes), unpaid interest (daily simple interest), and notes on payment events.
 */
export function optionalColumns(result: LoanResult) {
  const rows = result.schedule;
  return {
    rate: new Set(rows.map((r) => r.ratePercent)).size > 1,
    unpaid: rows.some((r) => d(r.unpaidInterest).gt(0)),
    notes: rows.some((r) => r.events.length > 0),
  };
}

export const OPTIONAL_HEADERS = {
  rate: 'Rate (%)',
  unpaid: 'Unpaid interest',
  notes: 'Notes',
} as const;

export function eventNotes(row: LoanResult['schedule'][number]): string {
  return row.events.map((e) => EVENT_TEXT[e]).join('; ');
}

/** Header row for the schedule in CSV and Excel. */
export function scheduleHeaders(result: LoanResult): string[] {
  const o = optionalColumns(result);
  return [
    ...SCHEDULE_COLUMNS,
    ...(o.rate ? [OPTIONAL_HEADERS.rate] : []),
    ...(o.unpaid ? [OPTIONAL_HEADERS.unpaid] : []),
    ...(o.notes ? [OPTIONAL_HEADERS.notes] : []),
  ];
}

export function loanTitle(result: LoanResult): string {
  return result.input.name.trim() || 'Loan';
}

export function paymentLabel(row: LoanResult['schedule'][number]): string {
  if (row.kind === 'deferral') return 'Pause';
  return row.kind === 'extra' ? 'Extra' : String(row.paymentNumber);
}

/** Label / value pairs describing the loan, shared by every format. */
export function detailRows(result: LoanResult): [string, string][] {
  const i = result.input;
  const s = result.summary;
  const rows: [string, string][] = [
    ['Loan', loanTitle(result)],
    ['Loan amount', d(i.loanAmount).toFixed(2)],
    ['Down payment', s.downPayment],
    ['Amount borrowed', s.principalBorrowed],
    ['Note rate (%)', s.noteRatePercent],
    ['Computed APR (%)', s.aprPercent ?? 'n/a'],
    ['Term (months)', String(i.termMonths)],
    ['Start date', i.startDate],
    ['First payment date', i.firstPaymentDate],
    ['Payment frequency', FREQUENCIES[i.frequency].label],
    ['Regular payment', s.regularPayment],
    ['Number of payments', String(s.numberOfPayments)],
    ['Payoff date', s.payoffDate],
    ['Final payment', s.finalPayment.payment],
    ['Total interest', s.totalInterest],
    ['Total fees', s.totalFees],
    ['Extra payments', s.totalExtraPayments],
    ['Total of payments', s.totalPayments],
    ['Total loan cost', s.totalLoanCost],
  ];
  if (Number(s.balloonAmount) > 0) rows.splice(13, 0, ['Balloon payment', s.balloonAmount]);
  return rows;
}

export function methodRows(result: LoanResult): string[] {
  const m = result.methodology;
  return [
    `Method: ${m.label}. ${m.description}`,
    `APR method: ${m.aprMethod}.`,
    ...m.assumptions,
    ...m.warnings.map((w) => `Warning: ${w}`),
    `Engine version ${result.engineVersion}.`,
  ];
}

export function comparisonRows(c: LoanComparison): [string, string, string][] {
  return [
    ['Payoff date', c.originalPayoffDate, c.newPayoffDate],
    ['Number of payments', String(c.originalNumberOfPayments), String(c.newNumberOfPayments)],
    ['Total interest', c.originalTotalInterest, c.newTotalInterest],
    ['Total loan cost', c.originalLoanCost, c.newLoanCost],
  ];
}

export function timeSavedText(c: LoanComparison): string {
  const { months, days } = c.timeSaved;
  const sign = months < 0 || days < 0 ? '-' : '';
  const m = Math.abs(months);
  const parts = [
    m >= 12 ? `${Math.floor(m / 12)} yr` : '',
    m % 12 ? `${m % 12} mo` : '',
    Math.abs(days) ? `${Math.abs(days)} days` : '',
  ];
  return sign + (parts.filter(Boolean).join(' ') || '0');
}

/** The comparison to report: against a provided original, or the engine's own extra-payment comparison. */
export function pickComparison(
  result: LoanResult,
  options: ReportOptions,
): LoanComparison | undefined {
  if (options.original) return compareResults(options.original, result);
  return result.extraPaymentComparison;
}
