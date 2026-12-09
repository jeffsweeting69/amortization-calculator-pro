import { addMonths, compareIso, type IsoDate } from './dates';
import { paymentDate } from './frequency';
import { ONE, d, roundMoney, type Decimal } from './money';
import type { LoanInput } from './validation';

/** One extra principal payment on a date. */
export interface ExtraEvent {
  date: IsoDate;
  amount: Decimal;
}

export function hasExtras(input: LoanInput): boolean {
  return (
    input.recurringExtras.some((x) => d(x.amount).gt(0)) ||
    input.oneTimeExtras.some((x) => d(x.amount).gt(0))
  );
}

/** Whole years from `start` to `date` (anniversaries reached). */
function yearsElapsed(start: IsoDate, date: IsoDate): number {
  let years = 0;
  while (compareIso(addMonths(start, 12 * (years + 1)), date) <= 0) years++;
  return years;
}

/**
 * Expands recurring and one-time extras into dated events up to `horizon` (the last
 * scheduled due date). Recurring amounts can rise each year by an amount or a percentage.
 */
export function expandExtras(
  input: LoanInput,
  dueDates: IsoDate[],
  horizon: IsoDate,
): ExtraEvent[] {
  const events: ExtraEvent[] = [];
  for (const x of input.recurringExtras) {
    const base = d(x.amount);
    if (base.lte(0)) continue;
    const end = x.endDate && compareIso(x.endDate, horizon) < 0 ? x.endDate : horizon;
    const dates: IsoDate[] =
      x.frequency === 'per-payment'
        ? dueDates.filter(
            (date) => compareIso(date, x.startDate) >= 0 && compareIso(date, end) <= 0,
          )
        : (() => {
            const out: IsoDate[] = [];
            for (let i = 0; i < 100_000; i++) {
              const date = paymentDate(
                x.startDate,
                i,
                x.frequency as Exclude<typeof x.frequency, 'per-payment'>,
              );
              if (compareIso(date, end) > 0) break;
              out.push(date);
            }
            return out;
          })();
    for (const date of dates) {
      const years = x.increaseKind === 'none' ? 0 : yearsElapsed(x.startDate, date);
      let amount = base;
      if (x.increaseKind === 'amount') amount = base.plus(d(x.increaseValue).times(years));
      if (x.increaseKind === 'percent')
        amount = roundMoney(base.times(ONE.plus(d(x.increaseValue).div(100)).pow(years)));
      events.push({ date, amount: roundMoney(amount) });
    }
  }
  for (const x of input.oneTimeExtras) {
    const amount = roundMoney(d(x.amount));
    if (amount.gt(0) && compareIso(x.date, horizon) <= 0) events.push({ date: x.date, amount });
  }
  // Stable sort by date keeps same-day extras in entry order.
  return events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => compareIso(a.e.date, b.e.date) || a.i - b.i)
    .map(({ e }) => e);
}
