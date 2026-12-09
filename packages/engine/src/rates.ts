import { compareIso, type IsoDate } from './dates';
import { Decimal, ZERO, d } from './money';
import type { LoanInput } from './validation';

/** A note rate (annual, as a decimal fraction) effective for interest accruing from `date`. */
export interface RateEvent {
  date: IsoDate;
  rate: Decimal;
}

/** How an ARM adjustment was set, kept so the caps can be checked and explained. */
export interface ArmAdjustment {
  paymentNumber: number;
  date: IsoDate;
  indexPercent: Decimal;
  fullyIndexedPercent: Decimal;
  ratePercent: Decimal;
  /** Bounds the rate had to stay within at this adjustment. */
  lowPercent: Decimal;
  highPercent: Decimal;
}

/** Rounds to the nearest multiple of `step` (percent), halves up. Step 0 leaves the value as is. */
export function roundToStep(value: Decimal, step: Decimal): Decimal {
  if (step.lte(0)) return value;
  return value.div(step).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).times(step);
}

/**
 * ARM adjustments. Adjustment k takes effect on the due date of payment
 * initialFixedMonths + k * adjustEveryMonths, so the next payment is the first at the new rate.
 * New rate = index on that date + margin, rounded to the step, then held within the first or
 * periodic cap of the previous rate, the lifetime cap above the start rate, and the floor.
 */
export function armAdjustments(input: LoanInput, dates: IsoDate[], n: number): ArmAdjustment[] {
  const arm = input.arm;
  if (!arm) return [];
  const start = d(input.annualRatePercent);
  const floor = d(arm.floorPercent ?? arm.marginPercent);
  const ceiling = start.plus(arm.lifetimeCapPercent);
  const indexChanges = [...arm.indexChanges].sort((a, b) => compareIso(a.date, b.date));
  const out: ArmAdjustment[] = [];
  let previous = start;
  for (let k = 0; ; k++) {
    const paymentNumber = arm.initialFixedMonths + k * arm.adjustEveryMonths;
    if (paymentNumber >= n) break;
    const date = dates[paymentNumber - 1] as IsoDate;
    let index = d(arm.indexPercent);
    for (const c of indexChanges) if (compareIso(c.date, date) <= 0) index = d(c.indexPercent);
    const fullyIndexed = roundToStep(index.plus(arm.marginPercent), d(arm.roundingStepPercent));
    const cap = d(k === 0 ? arm.initialCapPercent : arm.periodicCapPercent);
    const low = Decimal.max(previous.minus(cap), floor, ZERO);
    const high = Decimal.min(previous.plus(cap), ceiling);
    // If the floor sits above the allowed step (rare), the floor wins.
    const rate = Decimal.max(Decimal.min(fullyIndexed, high), low);
    out.push({
      paymentNumber,
      date,
      indexPercent: index,
      fullyIndexedPercent: fullyIndexed,
      ratePercent: rate,
      lowPercent: low,
      highPercent: Decimal.max(high, low),
    });
    previous = rate;
  }
  return out;
}

/** All rate changes in date order (stable), from the ARM or from the rates the user entered. */
export function rateEvents(input: LoanInput, adjustments: ArmAdjustment[]): RateEvent[] {
  const list = input.arm
    ? adjustments.map((a) => ({ date: a.date, rate: a.ratePercent.div(100) }))
    : input.rateChanges.map((c) => ({ date: c.date, rate: d(c.ratePercent).div(100) }));
  return list
    .map((e, i) => ({ e, i }))
    .sort((a, b) => compareIso(a.e.date, b.e.date) || a.i - b.i)
    .map(({ e }) => e);
}

/** The note rate in effect on a date: the last change on or before it, else the start rate. */
export function rateOn(events: RateEvent[], start: Decimal, date: IsoDate): Decimal {
  let rate = start;
  for (const e of events) {
    if (compareIso(e.date, date) <= 0) rate = e.rate;
    else break;
  }
  return rate;
}
