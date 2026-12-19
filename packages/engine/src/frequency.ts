import {
  addDays,
  addMonths,
  daysInMonth,
  isLastDayOfMonth,
  parseIso,
  toIso,
  type IsoDate,
} from './dates';

export type Frequency =
  'weekly' | 'biweekly' | 'semimonthly' | 'monthly' | 'quarterly' | 'semiannual' | 'annual';

export interface FrequencyInfo {
  label: string;
  periodsPerYear: number;
  /** Whole months per period for month-based frequencies. */
  months?: number;
  /** Days per period for week-based frequencies. */
  days?: number;
}

export const FREQUENCIES: Record<Frequency, FrequencyInfo> = {
  weekly: { label: 'Weekly', periodsPerYear: 52, days: 7 },
  biweekly: { label: 'Every two weeks (biweekly)', periodsPerYear: 26, days: 14 },
  semimonthly: { label: 'Twice a month (semimonthly)', periodsPerYear: 24 },
  monthly: { label: 'Monthly', periodsPerYear: 12, months: 1 },
  quarterly: { label: 'Quarterly', periodsPerYear: 4, months: 3 },
  semiannual: { label: 'Every six months', periodsPerYear: 2, months: 6 },
  annual: { label: 'Annually', periodsPerYear: 1, months: 12 },
};

export function isMonthBased(frequency: Frequency): boolean {
  return FREQUENCIES[frequency].months !== undefined;
}

/** Number of scheduled payments for a term given in months, e.g. 360 months weekly = 1,560. */
export function paymentCount(termMonths: number, frequency: Frequency): number {
  return Math.round((termMonths * FREQUENCIES[frequency].periodsPerYear) / 12);
}

/**
 * The due date of payment number `index` (0-based), counted from the first payment date.
 * Month-based schedules keep the first payment's day of month; a first payment on the
 * last day of a month stays on the last day of each month. Semimonthly payments fall on
 * the first payment's day and 15 days later (for example the 1st and 16th).
 */
export function paymentDate(first: IsoDate, index: number, frequency: Frequency): IsoDate {
  const info = FREQUENCIES[frequency];
  if (info.days !== undefined) return addDays(first, index * info.days);
  if (info.months !== undefined) {
    const anchor = isLastDayOfMonth(first) ? 31 : parseIso(first).d;
    return addMonths(first, index * info.months, anchor);
  }
  // Semimonthly.
  const { y, m, d } = parseIso(first);
  const monthOffset = Math.floor(index / 2);
  const second = index % 2 === 1;
  const base = addMonths(toIso({ y, m, d: 1 }), monthOffset + (second && d > 15 ? 1 : 0), 1);
  const { y: ty, m: tm } = parseIso(base);
  const day = second ? (d > 15 ? d - 15 : d + 15) : d;
  return toIso({ y: ty, m: tm, d: Math.min(day, daysInMonth(ty, tm)) });
}

export function paymentDates(first: IsoDate, count: number, frequency: Frequency): IsoDate[] {
  return Array.from({ length: count }, (_, i) => paymentDate(first, i, frequency));
}

/** The due date one regular period after `date`, as the second payment of a series starting there. */
export function periodAfter(date: IsoDate, frequency: Frequency): IsoDate {
  return paymentDate(date, 1, frequency);
}

/** The date one regular period before the due date `first`: where its regular period starts. */
export function periodBefore(first: IsoDate, frequency: Frequency): IsoDate {
  const info = FREQUENCIES[frequency];
  if (info.days !== undefined) return addDays(first, -info.days);
  if (info.months !== undefined)
    return addMonths(first, -info.months, isLastDayOfMonth(first) ? 31 : parseIso(first).d);
  // Semimonthly: the 16th -> the 1st; the 1st -> the 16th of the month before.
  const { y, m, d } = parseIso(first);
  if (d > 15) return toIso({ y, m, d: d - 15 });
  const prev = parseIso(addMonths(toIso({ y, m, d: 1 }), -1, 1));
  return toIso({ y: prev.y, m: prev.m, d: Math.min(d + 15, daysInMonth(prev.y, prev.m)) });
}
