import { addMonths, compareIso, type IsoDate } from './dates';
import { paymentCount, paymentDate } from './frequency';
import type { LoanInput } from './validation';

/** A payment pause placed before a payment: interest accrues from `from` to `to`. */
export interface DeferralSpan {
  from: IsoDate;
  to: IsoDate;
  /** Payment periods skipped. */
  periods: number;
  interest: 'capitalize' | 'waive';
}

export interface Timeline {
  /** When amortization starts: the start date, or the end of the grace period. */
  amortizationStart: IsoDate;
  /** Scheduled payments in the term. */
  n: number;
  /** Payments the level payment is spread over: n, or more for a balloon loan. */
  nAmortization: number;
  /** Due dates for every payment 0 .. nAmortization-1 (beyond n only for solving the payment). */
  dates: IsoDate[];
  /** Start of the accrual period for each payment. */
  periodStarts: IsoDate[];
  /** Deferment before a payment, by payment index. */
  deferrals: Map<number, DeferralSpan>;
  /** Deferments that start after the last payment and so never apply. */
  unusedDeferrals: number[];
}

/**
 * Due dates after deferments. Payments follow the regular series from the first payment date;
 * a deferment of M months skips the payments due from its start date for M months' worth of
 * periods, so every later payment moves back and the maturity date is extended.
 */
export function buildTimeline(input: LoanInput): Timeline {
  const amortizationStart =
    input.gracePeriodMonths > 0
      ? addMonths(input.startDate, input.gracePeriodMonths)
      : input.startDate;
  const n = paymentCount(input.termMonths, input.frequency);
  const nAmortization =
    input.amortizationMonths > 0 ? paymentCount(input.amortizationMonths, input.frequency) : n;
  const series = (i: number) => paymentDate(input.firstPaymentDate, i, input.frequency);

  // Stable order by start date.
  const order = input.deferrals
    .map((x, i) => ({ x, i }))
    .sort((a, b) => compareIso(a.x.startDate, b.x.startDate) || a.i - b.i);
  const applied = new Set<number>();
  const deferrals = new Map<number, DeferralSpan>();
  const dates: IsoDate[] = [];
  const periodStarts: IsoDate[] = [];
  let offset = 0;
  for (let j = 0; j < nAmortization; j++) {
    let periods = 0;
    let kind: DeferralSpan['interest'] | null = null;
    for (const { x, i } of order) {
      if (applied.has(i)) continue;
      if (compareIso(series(j + offset), x.startDate) >= 0) {
        const k = Math.max(1, paymentCount(x.months, input.frequency));
        offset += k;
        periods += k;
        kind ??= x.interest;
        applied.add(i);
      }
    }
    const previous = j === 0 ? amortizationStart : (dates[j - 1] as IsoDate);
    dates.push(series(j + offset));
    if (periods > 0) {
      const to = series(j + offset - 1);
      deferrals.set(j, { from: previous, to, periods, interest: kind ?? 'capitalize' });
      periodStarts.push(to);
    } else {
      periodStarts.push(previous);
    }
  }
  // A deferment counts only if it lands before the final payment of the term.
  const usedBeforeEnd = new Set<number>();
  for (const { x, i } of order) {
    if (!applied.has(i)) continue;
    const lastDue = dates[n - 1] as IsoDate;
    if (compareIso(x.startDate, lastDue) <= 0) usedBeforeEnd.add(i);
  }
  const unusedDeferrals = input.deferrals.map((_, i) => i).filter((i) => !usedBeforeEnd.has(i));
  // Deferments that only touch the virtual balloon-amortization tail are dropped.
  for (const j of [...deferrals.keys()]) if (j >= n) deferrals.delete(j);
  return { amortizationStart, n, nAmortization, dates, periodStarts, deferrals, unusedDeferrals };
}
