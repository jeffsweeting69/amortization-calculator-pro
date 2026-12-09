import type { LoanResult } from '@acp/engine';
import {
  ESTIMATE_NOTICE,
  eventNotes,
  optionalColumns,
  scheduleHeaders,
  loanTitle,
  paymentLabel,
  type ReportOptions,
} from './common';

/** Quotes a CSV field and neutralizes spreadsheet formula injection in text fields. */
export function csvField(value: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/**
 * Full schedule as CSV. Three leading lines identify the loan, the method and that the data is
 * a modeled estimate; a blank line separates them from the table.
 */
export function buildCsv(result: LoanResult, options: ReportOptions): string {
  const o = optionalColumns(result);
  const lines = [
    [`Amortization Calculator Pro report: ${loanTitle(result)}`, `Generated ${options.generatedAt}`]
      .map(csvField)
      .join(','),
    csvField(
      `Method: ${result.methodology.label}; ${result.methodology.dayCount ? `day count ${result.methodology.dayCount}; ` : ''}interest rounding ${result.methodology.interestRounding}`,
    ),
    csvField(ESTIMATE_NOTICE),
    '',
    scheduleHeaders(result).map(csvField).join(','),
    ...result.schedule.map((r) =>
      [
        paymentLabel(r),
        r.date,
        r.beginningBalance,
        r.scheduledPayment,
        r.additionalPayment,
        r.totalPayment,
        r.interest,
        r.principal,
        r.fees,
        r.endingBalance,
        r.cumulativeInterest,
        r.cumulativePrincipal,
        ...(o.rate ? [r.ratePercent] : []),
        ...(o.unpaid ? [r.unpaidInterest] : []),
        ...(o.notes ? [eventNotes(r)] : []),
      ]
        .map(csvField)
        .join(','),
    ),
  ];
  return `${lines.join('\r\n')}\r\n`;
}
