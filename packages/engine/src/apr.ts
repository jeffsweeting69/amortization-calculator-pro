import {
  addMonths,
  daysBetween,
  isLastDayOfMonth,
  parseIso,
  compareIso,
  type IsoDate,
} from './dates';
import { FREQUENCIES, type Frequency } from './frequency';
import type { Decimal } from './money';

/**
 * Annual percentage rate by the actuarial method of Regulation Z, Appendix J
 * (12 CFR 1026, Appendix J). The unit-period is the payment period. Each payment is
 * discounted over its whole unit-periods (t) and the remaining fraction (f):
 *
 *   amount financed = sum of P / ((1 + f*i) * (1 + i)^t)
 *
 * and APR = i * unit-periods per year. The rate iteration runs in double precision to
 * 1e-12; it never touches a money amount, and the result is reported to 3 decimals.
 */

export interface UnitTime {
  /** Whole unit-periods from the advance to the payment. */
  t: number;
  /** Remaining fraction of a unit-period (0 <= f < 1). */
  f: number;
}

function monthsBack(advance: IsoDate, payment: IsoDate): { months: number; remainderDays: number } {
  // Months are measured back from the later date (Appendix J (b)(3)(iv) and (b)(5)(ii)).
  const anchor = isLastDayOfMonth(payment) ? 31 : parseIso(payment).d;
  const a = parseIso(advance);
  const p = parseIso(payment);
  let m = Math.max(0, (p.y - a.y) * 12 + (p.m - a.m));
  const back = (n: number) => addMonths(payment, -n, anchor);
  while (m > 0 && compareIso(back(m), advance) < 0) m--;
  while (compareIso(back(m + 1), advance) >= 0) m++;
  return { months: m, remainderDays: daysBetween(advance, back(m)) };
}

/** Unit-periods between the advance and a payment date, per Appendix J (b)(5). */
export function unitTime(advance: IsoDate, payment: IsoDate, frequency: Frequency): UnitTime {
  const info = FREQUENCIES[frequency];
  if (info.days !== undefined) {
    const days = daysBetween(advance, payment);
    const t = Math.floor(days / info.days);
    return { t, f: (days - t * info.days) / info.days };
  }
  const { months, remainderDays } = monthsBack(advance, payment);
  if (frequency === 'semimonthly') {
    const days = 30 * months + remainderDays;
    const t = Math.floor(days / 15);
    return { t, f: (days - t * 15) / 15 };
  }
  const k = info.months ?? 1;
  if (k === 1) return { t: months, f: remainderDays / 30 };
  if (k === 12) {
    const t = Math.floor(months / 12);
    const remMonths = months - t * 12;
    if (remainderDays === 0) return { t, f: remMonths / 12 };
    const yearStart = addMonths(payment, -12 * t, isLastDayOfMonth(payment) ? 31 : undefined);
    return { t, f: daysBetween(advance, yearStart) / 365 };
  }
  const days = 30 * months + remainderDays;
  const unit = 30 * k;
  const t = Math.floor(days / unit);
  return { t, f: (days - t * unit) / unit };
}

export interface AprPayment {
  date: IsoDate;
  amount: Decimal | number | string;
}

export interface AprInput {
  amountFinanced: Decimal | number | string;
  advanceDate: IsoDate;
  frequency: Frequency;
  payments: AprPayment[];
}

/** APR as a percent (e.g. 9.6912), or null when it is undefined (nothing financed). */
export function computeApr(input: AprInput): number | null {
  const af = Number(input.amountFinanced.toString());
  if (!(af > 0) || input.payments.length === 0) return null;
  const flows = input.payments.map((p) => ({
    amount: Number(p.amount.toString()),
    ...unitTime(input.advanceDate, p.date, input.frequency),
  }));
  const pv = (i: number) =>
    flows.reduce((acc, c) => acc + c.amount / ((1 + c.f * i) * Math.pow(1 + i, c.t)), 0);

  const total = flows.reduce((acc, c) => acc + c.amount, 0);
  if (total <= af + 1e-9) return 0; // No finance charge (or a negative one): APR is zero.

  let lo = 0;
  let hi = 1;
  while (pv(hi) > af && hi < 1e6) hi *= 2;
  for (let n = 0; n < 300 && hi - lo > 1e-14; n++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > af) lo = mid;
    else hi = mid;
  }
  return ((lo + hi) / 2) * FREQUENCIES[input.frequency].periodsPerYear * 100;
}
