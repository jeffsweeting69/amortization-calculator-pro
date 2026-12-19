import { type Decimal, d } from './money';
import {
  addMonths,
  daysBetween,
  daysInMonth,
  isLeapYear,
  parseIso,
  toIso,
  type IsoDate,
} from './dates';

/** Day-count conventions a lender may use to turn a date range into a fraction of a year. */
export type DayCount = '30/360' | 'actual/365' | 'actual/360' | 'actual/actual';

export const DAY_COUNT_LABELS: Record<DayCount, string> = {
  '30/360': '30/360 (every month counts as 30 days, the year as 360)',
  'actual/365': 'Actual/365 (actual days over a 365-day year)',
  'actual/360': 'Actual/360 (actual days over a 360-day year)',
  'actual/actual': 'Actual/Actual (actual days over the actual length of each year)',
};

/**
 * 30/360 day count between two dates. A span of whole months on a monthly due-date series
 * (for example Jan 31 -> Feb 28 -> Mar 31, or Jan 30 -> Feb 28 -> Mar 30) counts 30 days a month,
 * so a February period is never short. Any other span uses US 30/360 (bond basis).
 */
export function days30360(start: IsoDate, end: IsoDate): number {
  const a = parseIso(start);
  const b = parseIso(end);
  const months = (b.y - a.y) * 12 + (b.m - a.m);
  if (months >= 1 && (addMonths(start, months) === end || addMonths(end, -months) === start))
    return 30 * months;
  let d1 = a.d;
  let d2 = b.d;
  const aLastFeb = a.m === 2 && d1 === daysInMonth(a.y, 2);
  const bLastFeb = b.m === 2 && d2 === daysInMonth(b.y, 2);
  if (aLastFeb && bLastFeb) d2 = 30;
  if (aLastFeb) d1 = 30;
  if (d2 === 31 && d1 >= 30) d2 = 30;
  if (d1 === 31) d1 = 30;
  return (b.y - a.y) * 360 + (b.m - a.m) * 30 + (d2 - d1);
}

/** A fraction of a year as numerator and denominator, so interest can divide last and stay exact. */
export interface YearFraction {
  num: Decimal;
  den: Decimal;
}

/** Fraction of a year between two dates under the given convention, as num / den. */
export function yearFractionParts(
  start: IsoDate,
  end: IsoDate,
  convention: DayCount,
): YearFraction {
  switch (convention) {
    case '30/360':
      return { num: d(days30360(start, end)), den: d(360) };
    case 'actual/365':
      return { num: d(daysBetween(start, end)), den: d(365) };
    case 'actual/360':
      return { num: d(daysBetween(start, end)), den: d(360) };
    case 'actual/actual': {
      // ISDA: the days falling in each calendar year are divided by that year's length.
      const a = parseIso(start);
      const b = parseIso(end);
      const len = (y: number) => (isLeapYear(y) ? 366 : 365);
      if (a.y === b.y) return { num: d(daysBetween(start, end)), den: d(len(a.y)) };
      const first = daysBetween(start, toIso({ y: a.y + 1, m: 1, d: 1 }));
      const last = daysBetween(toIso({ y: b.y, m: 1, d: 1 }), end);
      const la = len(a.y);
      const lb = len(b.y);
      // first/la + (whole years) + last/lb over the common denominator la*lb
      return { num: d(first * lb + (b.y - a.y - 1) * la * lb + last * la), den: d(la * lb) };
    }
  }
}

/** Fraction of a year between two dates under the given convention. */
export function yearFraction(start: IsoDate, end: IsoDate, convention: DayCount): Decimal {
  const { num, den } = yearFractionParts(start, end, convention);
  return num.div(den);
}
