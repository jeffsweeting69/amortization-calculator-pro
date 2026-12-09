import { d, money, ZERO, type Decimal } from './money';
import type { LoanResult } from './types';

/**
 * What a borrower has paid and still owes after each payment number k (0 = at closing).
 * position_k = cash paid at closing + payments 1..k + balance after k - cash received.
 * Two loans for the same purpose are compared by their positions at the same k: the lower one is
 * ahead. Rows are matched by payment number, so both loans must use the same payment frequency.
 */
export function positions(
  result: LoanResult,
  upfront: Decimal,
  received: Decimal,
  upTo: number,
): Decimal[] {
  const out: Decimal[] = [];
  const opening = d(result.schedule[0]?.beginningBalance ?? 0);
  let paid = upfront.minus(received);
  let balance = opening;
  const byNumber = new Map<number, { total: Decimal; end: Decimal }>();
  // Extra rows (separate principal payments) count toward the next scheduled payment number.
  let pending = ZERO;
  for (const r of result.schedule) {
    if (r.paymentNumber === null) {
      pending = pending.plus(r.totalPayment);
      continue;
    }
    byNumber.set(r.paymentNumber, { total: pending.plus(r.totalPayment), end: d(r.endingBalance) });
    pending = ZERO;
  }
  out.push(paid.plus(balance));
  for (let k = 1; k <= upTo; k++) {
    const row = byNumber.get(k);
    if (row) {
      paid = paid.plus(row.total);
      balance = row.end;
    } else if (k > result.summary.numberOfPayments) {
      balance = ZERO;
    }
    out.push(paid.plus(balance));
  }
  return out;
}

/** First k at which `challenger` is ahead of or level with `baseline`; null if it never is. */
export function breakEven(baseline: Decimal[], challenger: Decimal[]): number | null {
  const n = Math.min(baseline.length, challenger.length);
  for (let k = 0; k < n; k++) if (challenger[k]!.lte(baseline[k]!)) return k;
  return null;
}

export const savingsSeries = (baseline: Decimal[], challenger: Decimal[]): string[] =>
  baseline.map((b, k) => money(b.minus(challenger[k] ?? challenger.at(-1)!)));
