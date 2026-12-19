import { addMonths, compareIso } from './dates';
import { d, money, ZERO } from './money';
import { breakEven, positions } from './netPosition';
import type { LoanResult } from './types';

export interface LoanMetrics {
  /** First scheduled payment. */
  payment: string;
  totalInterest: string;
  totalFees: string;
  /** Payments plus fees paid at closing. */
  totalLoanCost: string;
  /** Interest and fees in the first five years: the cost of borrowing if you sell or refinance then. */
  fiveYearCost: string;
  /** Everything paid in the first five years, including fees at closing. */
  fiveYearPayments: string;
  balanceAfterFiveYears: string;
  payoffDate: string;
  aprPercent: string | null;
  /** Total loan cost saved against the most expensive loan compared. */
  savingsVsHighest: string;
  /**
   * Against loan 1 (meaningful when both buy the same thing): the first payment number at which this loan has cost less in total, counting
   * fees, payments and the balance still owed. 0 = from the start, null = never (or this is loan 1).
   */
  breakEvenVsFirst: number | null;
}

/**
 * Side-by-side metrics for up to four loans, each from its own checked engine run. Every metric is
 * read from the loan's own schedule, so it reconciles with the single-loan calculator exactly.
 */
export function compareLoans(results: LoanResult[]): LoanMetrics[] {
  const highest = results.reduce(
    (m, r) => (d(r.summary.totalLoanCost).gt(m) ? d(r.summary.totalLoanCost) : m),
    ZERO,
  );
  const horizon = Math.max(...results.map((r) => r.summary.numberOfPayments));
  const pos = results.map((r) =>
    positions(
      r,
      d(r.summary.originationFees).plus(r.summary.closingCosts).plus(r.summary.downPayment),
      ZERO,
      horizon,
    ),
  );
  const sameFrequency = results.every((r) => r.input.frequency === results[0]!.input.frequency);
  return results.map((r, idx) => {
    const s = r.summary;
    const fiveYears = addMonths(r.input.startDate, 60);
    const within = r.schedule.filter((x) => compareIso(x.date, fiveYears) <= 0);
    const paid = within.reduce((a, x) => a.plus(x.totalPayment), ZERO);
    const interest = within.reduce((a, x) => a.plus(x.interest), ZERO);
    const fees = within.reduce((a, x) => a.plus(x.fees), ZERO);
    const balance = within.at(-1)?.endingBalance ?? r.schedule[0]?.beginningBalance ?? '0.00';
    const atClosing = d(s.originationFees).plus(s.closingCosts);
    return {
      payment: s.paymentChanges.length > 1 ? s.initialPayment : s.regularPayment,
      totalInterest: s.totalInterest,
      // Fees here include third-party closing costs, which the APR leaves out.
      totalFees: money(d(s.totalFees).plus(s.closingCosts)),
      totalLoanCost: s.totalLoanCost,
      fiveYearCost: money(interest.plus(fees).plus(atClosing).plus(s.financedFees)),
      fiveYearPayments: money(paid.plus(atClosing)),
      balanceAfterFiveYears: balance,
      payoffDate: s.payoffDate,
      aprPercent: s.aprPercent,
      savingsVsHighest: money(highest.minus(s.totalLoanCost)),
      breakEvenVsFirst: idx === 0 || !sameFrequency ? null : breakEven(pos[0]!, pos[idx]!),
    };
  });
}
