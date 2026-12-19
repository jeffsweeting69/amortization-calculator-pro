import { compareIso, daysBetween, type IsoDate } from './dates';
import { expandExtras, type ExtraEvent } from './extras';
import { days30360, yearFractionParts, type YearFraction } from './daycount';
import { FREQUENCIES } from './frequency';
import { Decimal, ZERO, d, roundMoney } from './money';
import { armAdjustments, rateEvents, rateOn, type ArmAdjustment, type RateEvent } from './rates';
import { buildTimeline, type Timeline } from './timeline';
import type { LoanInput } from './validation';

import type { PaymentEvent } from './types';

/** A schedule row with Decimal values, used inside the engine and by the invariant checks. */
export interface RawRow {
  /** Row index, 1-based. */
  number: number;
  /** Scheduled payment number, or null for an extra payment or a deferment. */
  paymentNumber: number | null;
  kind: 'scheduled' | 'extra' | 'deferral';
  date: IsoDate;
  beginningBalance: Decimal;
  scheduledPayment: Decimal;
  additionalPayment: Decimal;
  totalPayment: Decimal;
  interest: Decimal;
  principal: Decimal;
  fees: Decimal;
  endingBalance: Decimal;
  cumulativeInterest: Decimal;
  cumulativePrincipal: Decimal;
  /** Annual note rate in effect for the row, in percent. */
  ratePercent: Decimal;
  /** Daily simple interest only: interest accrued but not yet paid after this row. */
  unpaidInterest: Decimal;
  events: PaymentEvent[];
  isFinal: boolean;
  includesBalloon: boolean;
}

export interface RawSchedule {
  rows: RawRow[];
  /** The level payment used: the required payment, or a larger override. */
  regularPayment: Decimal;
  /** The first level payment that repays the loan over its term. */
  requiredPayment: Decimal;
  /** Scheduled (not extra-only) payments made. */
  scheduledCount: number;
  extrasApplied: boolean;
  recastsApplied: boolean;
  /** Unrounded level payment the solver first found. */
  exactPayment: Decimal;
  openingBalance: Decimal;
  capitalizedInterest: Decimal;
  amortizationStart: IsoDate;
  /** Due dates in the term. */
  dates: IsoDate[];
  periodFractions: YearFraction[];
  annualRate: Decimal;
  negativeAmortizationPeriods: number[];
  /** Scheduled payments that were interest only. */
  interestOnlyCount: number;
  armAdjustments: ArmAdjustment[];
  rateEvents: RateEvent[];
  /** True when any Phase 3 structure is in use (the level-payment rounding bound does not apply). */
  advanced: boolean;
}

/** The annual note rate as a decimal fraction (6% -> 0.06). */
export function annualRate(input: LoanInput): Decimal {
  return d(input.annualRatePercent).div(100);
}

const isDateBased = (input: LoanInput) =>
  input.accrualMethod === 'actual-days' || input.accrualMethod === 'daily-simple';

/** Fraction of a year over which interest accrues between two dates, per the accrual method. */
export function accrualFraction(input: LoanInput, from: IsoDate, to: IsoDate): YearFraction {
  switch (input.accrualMethod) {
    case 'standard':
      // Every period is exactly 1 / periods-per-year, whatever the calendar says.
      return { num: d(1), den: d(FREQUENCIES[input.frequency].periodsPerYear) };
    case 'monthly-30-360':
      return { num: d(days30360(from, to)), den: d(360) };
    case 'actual-days':
    case 'daily-simple':
      return yearFractionParts(from, to, input.dayCount);
  }
}

function graceFraction(input: LoanInput, start: IsoDate, end: IsoDate): YearFraction {
  if (input.accrualMethod === 'standard') return { num: d(input.gracePeriodMonths), den: d(12) };
  return accrualFraction(input, start, end);
}

/** Exact interest before rounding: balance x rate x num / den, dividing last so exact halves stay exact. */
function rawInterest(balance: Decimal, rate: Decimal, f: YearFraction): Decimal {
  return balance.times(rate).times(f.num).div(f.den);
}

/**
 * Exact interest on a balance from `from` to `to` for the date-based methods, split at every
 * rate change strictly inside the range so each piece uses its own rate.
 */
function accrueDays(
  input: LoanInput,
  events: RateEvent[],
  start: Decimal,
  balance: Decimal,
  from: IsoDate,
  to: IsoDate,
): Decimal {
  let total = ZERO;
  let a = from;
  for (const e of events) {
    if (compareIso(e.date, a) <= 0) continue;
    if (compareIso(e.date, to) >= 0) break;
    total = total.plus(
      rawInterest(balance, rateOn(events, start, a), accrualFraction(input, a, e.date)),
    );
    a = e.date;
  }
  return total.plus(rawInterest(balance, rateOn(events, start, a), accrualFraction(input, a, to)));
}

/** Builds the full amortization schedule for validated input. */
export function buildSchedule(input: LoanInput): RawSchedule {
  const startRate = annualRate(input);
  const principalBorrowed = d(input.loanAmount).minus(input.downPayment);
  const openingBalance = principalBorrowed.plus(input.financedFees);
  const balloon = d(input.balloonAmount);
  const ppy = FREQUENCIES[input.frequency].periodsPerYear;
  const tl: Timeline = buildTimeline(input);
  const { n, nAmortization, dates: allDates, periodStarts, amortizationStart } = tl;
  const dates = allDates.slice(0, n);
  const dateBased = isDateBased(input);
  const daily = input.accrualMethod === 'daily-simple';

  const adjustments = armAdjustments(input, allDates, n);
  const events = rateEvents(input, adjustments);
  const rateAt = (date: IsoDate) => rateOn(events, startRate, date);

  // Grace period: no payments; simple interest accrues at the start rate and is added to the
  // balance at its end.
  const capitalizedInterest =
    input.gracePeriodMonths > 0
      ? roundMoney(
          rawInterest(
            openingBalance,
            startRate,
            graceFraction(input, input.startDate, amortizationStart),
          ),
          input.interestRounding,
        )
      : ZERO;
  const amortizedBalance = openingBalance.plus(capitalizedInterest);

  const fractions = allDates.map((date, j) =>
    accrualFraction(input, periodStarts[j] as IsoDate, date),
  );
  const target = input.amortizationMonths > 0 ? ZERO : balloon;

  /**
   * The level payment that takes `balance` at the start of period j to the target over the
   * remaining amortization periods, assuming `rate` holds. Remainder after the last period is
   * linear in the payment A: c0 - A * c1.
   */
  const solveExact = (balance: Decimal, j: number, rate: Decimal): Decimal => {
    let c0 = balance;
    let c1 = ZERO;
    for (let k = j; k < nAmortization; k++) {
      const growth = d(1).plus(rawInterest(d(1), rate, fractions[k] as YearFraction));
      c0 = c0.times(growth);
      c1 = c1.times(growth).plus(1);
    }
    return c0.minus(target).div(c1);
  };
  const roundPayment = (x: Decimal) =>
    roundMoney(x, input.paymentRounding === 'up' ? 'up' : 'half-up');

  const override =
    input.paymentOverride !== undefined && d(input.paymentOverride).gt(0)
      ? d(input.paymentOverride)
      : null;
  const ioCount =
    input.interestOnlyMonths > 0
      ? Math.min(n - 1, Math.round((input.interestOnlyMonths * ppy) / 12))
      : 0;
  const steps = [...input.paymentSteps].sort((a, b) => a.fromPayment - b.fromPayment);
  const negAm = input.negativeAmortization;
  const mode: 'level' | 'steps' | 'negam' = steps.length ? 'steps' : negAm ? 'negam' : 'level';
  const recalculateOnRate = mode === 'level' && input.rateChangePayment === 'recalculate';

  const extras = expandExtras(input, dates, dates.at(-1) as IsoDate);
  const recasts = input.recasts
    .map((r, i) => ({ r, i }))
    .sort((a, b) => compareIso(a.r.date, b.r.date) || a.i - b.i)
    .map(({ r }) => ({ date: r.date, amount: roundMoney(d(r.amount)), fee: roundMoney(d(r.fee)) }));
  const actualDates = new Map(input.paymentDateChanges.map((c) => [c.paymentNumber - 1, c.date]));

  const rows: RawRow[] = [];
  const negativeAmortizationPeriods: number[] = [];
  let balance = amortizedBalance;
  let unpaid = ZERO;
  let cumulativeInterest = ZERO;
  let cumulativePrincipal = ZERO;
  let rowNumber = 0;
  let scheduledCount = 0;
  let interestOnlyCount = 0;
  let done = false;
  let nextExtra = 0;
  let nextRecast = 0;
  let recastPending = false;
  let level: Decimal | null = null;
  let levelRate: Decimal | null = null;
  let requiredPayment: Decimal | null = null;
  let exactPayment: Decimal | null = null;
  let payment = ZERO; // current scheduled payment in steps and negative-amortization modes
  let previousRate = startRate;
  let lastActual = amortizationStart; // daily simple interest accrues from the last payment made

  const push = (row: Omit<RawRow, 'number' | 'cumulativeInterest' | 'cumulativePrincipal'>) => {
    cumulativeInterest = cumulativeInterest.plus(row.interest);
    cumulativePrincipal = cumulativePrincipal.plus(row.principal);
    rows.push({ ...row, number: ++rowNumber, cumulativeInterest, cumulativePrincipal });
    balance = row.endingBalance;
  };
  const pct = (r: Decimal) => r.times(100);

  const solveLevel = (j: number, rate: Decimal) => {
    const exact = solveExact(balance.plus(unpaid), j, rate);
    exactPayment ??= exact;
    const p = roundPayment(exact);
    requiredPayment ??= p;
    return p;
  };

  for (let j = 0; j < n && !done; j++) {
    const due = dates[j] as IsoDate;
    const periodStart = periodStarts[j] as IsoDate;
    const isLast = j === n - 1;
    const rowEvents: PaymentEvent[] = [];

    // A deferment before this payment: no payment; interest is capitalized or forgiven.
    const deferral = tl.deferrals.get(j);
    if (deferral) {
      const from = daily ? lastActual : deferral.from;
      const deferRate = rateAt(deferral.from);
      const exact = dateBased
        ? accrueDays(input, events, startRate, balance, from, deferral.to)
        : input.accrualMethod === 'standard'
          ? rawInterest(balance, deferRate, { num: d(deferral.periods), den: d(ppy) })
          : rawInterest(balance, deferRate, accrualFraction(input, deferral.from, deferral.to));
      const capitalized =
        deferral.interest === 'capitalize'
          ? roundMoney(exact, input.interestRounding).plus(unpaid)
          : ZERO;
      if (deferral.interest === 'capitalize') unpaid = ZERO;
      push({
        paymentNumber: null,
        kind: 'deferral',
        date: deferral.to,
        beginningBalance: balance,
        scheduledPayment: ZERO,
        additionalPayment: ZERO,
        totalPayment: ZERO,
        interest: capitalized,
        principal: capitalized.neg(),
        fees: ZERO,
        endingBalance: balance.plus(capitalized),
        ratePercent: pct(deferRate),
        unpaidInterest: unpaid,
        events: ['deferral'],
        isFinal: false,
        includesBalloon: false,
      });
      lastActual = deferral.to;
      rowEvents.push('deferral-ends');
    }

    const rate = rateAt(periodStart);
    if (!rate.eq(previousRate)) rowEvents.push('rate-change');
    previousRate = rate;
    const interestOnly = j < ioCount;
    if (interestOnly) rowEvents.push('interest-only');
    if (j === ioCount && ioCount > 0) rowEvents.push('interest-only-ends');
    if (recastPending) rowEvents.push('recast');
    recastPending = false;

    // The scheduled payment for this period.
    let scheduled: Decimal | null = null; // null: interest only, set once interest is known
    if (mode === 'level') {
      if (!interestOnly) {
        const recalc =
          level === null ||
          rowEvents.includes('interest-only-ends') ||
          rowEvents.includes('deferral-ends') ||
          rowEvents.includes('recast') ||
          (recalculateOnRate && levelRate !== null && !rate.eq(levelRate));
        if (recalc) {
          level = solveLevel(j, rate);
          levelRate = rate;
        }
        scheduled = override && override.gt(level as Decimal) ? override : (level as Decimal);
      }
    } else if (mode === 'steps') {
      if (j === 0) payment = solveLevel(0, rate);
      const step = steps.filter((s) => s.fromPayment <= j + 1).at(-1);
      if (step && step.fromPayment === j + 1) {
        payment = roundMoney(d(step.amount));
        rowEvents.push('payment-step');
      }
      scheduled = payment;
    } else if (negAm) {
      const full = () => roundPayment(solveExact(balance, j, rate));
      if (j === 0) {
        requiredPayment = roundPayment(solveExact(balance, 0, rate));
        exactPayment = solveExact(balance, 0, rate);
        payment = roundMoney(d(negAm.startPayment));
      } else if (balance.gt(amortizedBalance.times(negAm.balanceCapPercent).div(100))) {
        payment = full();
        rowEvents.push('balance-cap');
      } else if (j % negAm.recastEveryMonths === 0) {
        payment = full();
        rowEvents.push('recast');
      } else if (j % 12 === 0) {
        // The payment moves toward the fully amortizing amount, by at most the cap either way.
        const cap = d(negAm.paymentIncreaseCapPercent).div(100);
        const raised = roundMoney(payment.times(d(1).plus(cap)));
        const lowered = roundMoney(payment.times(d(1).minus(cap)));
        payment = Decimal.max(lowered, Decimal.min(full(), raised));
        rowEvents.push('payment-adjustment');
      }
      scheduled = payment;
    }

    // Interest for the period. Period methods charge it on the balance at the start of the
    // period; the date-based methods accrue piece by piece as extra principal lands.
    const accrualStart = daily ? lastActual : periodStart;
    const payDate = daily ? (actualDates.get(j) ?? due) : due;
    const periodOpening = balance;
    let accrued = ZERO; // exact, unrounded
    let accruedFrom = accrualStart;
    let heldExtra = ZERO;
    const fraction = fractions[j] as YearFraction;

    while (nextExtra < extras.length && !done) {
      const extra = extras[nextExtra] as ExtraEvent;
      const c = compareIso(extra.date, due);
      const inPeriod = input.extraApplication === 'held-until-next' ? c < 0 : c <= 0;
      if (!inPeriod) break;
      nextExtra++;
      const onItsOwnDate =
        input.extraApplication === 'principal-on-date' &&
        compareIso(extra.date, due) < 0 &&
        compareIso(extra.date, periodStart) > 0;
      if (!onItsOwnDate) {
        heldExtra = heldExtra.plus(extra.amount);
        continue;
      }
      // Applied directly to principal on its own date.
      if (dateBased) {
        accrued = accrued.plus(
          accrueDays(input, events, startRate, balance, accruedFrom, extra.date),
        );
        accruedFrom = extra.date;
      }
      if (extra.amount.gte(balance)) {
        // Pays the loan off between due dates: the balance plus interest owed to this date.
        const interestToDate = dateBased
          ? roundMoney(accrued, input.interestRounding).plus(unpaid)
          : roundMoney(
              rawInterest(periodOpening, rate, fraction)
                .times(daysBetween(periodStart, extra.date))
                .div(Math.max(1, daysBetween(periodStart, due))),
              input.interestRounding,
            );
        const total = balance.plus(interestToDate);
        unpaid = ZERO;
        push({
          paymentNumber: null,
          kind: 'extra',
          date: extra.date,
          beginningBalance: balance,
          scheduledPayment: ZERO,
          additionalPayment: total,
          totalPayment: total,
          interest: interestToDate,
          principal: balance,
          fees: ZERO,
          endingBalance: ZERO,
          ratePercent: pct(rateAt(extra.date)),
          unpaidInterest: ZERO,
          events: [],
          isFinal: true,
          includesBalloon: false,
        });
        done = true;
        break;
      }
      // With daily simple interest, the extra pays interest still owed before principal.
      const extraInterest = daily ? Decimal.min(unpaid, extra.amount) : ZERO;
      unpaid = unpaid.minus(extraInterest);
      const extraPrincipal = extra.amount.minus(extraInterest);
      push({
        paymentNumber: null,
        kind: 'extra',
        date: extra.date,
        beginningBalance: balance,
        scheduledPayment: ZERO,
        additionalPayment: extra.amount,
        totalPayment: extra.amount,
        interest: extraInterest,
        principal: extraPrincipal,
        fees: ZERO,
        endingBalance: balance.minus(extraPrincipal),
        ratePercent: pct(rateAt(extra.date)),
        unpaidInterest: unpaid,
        events: [],
        isFinal: false,
        includesBalloon: false,
      });
    }
    if (done) break;

    const exactInterest = dateBased
      ? accrued.plus(accrueDays(input, events, startRate, balance, accruedFrom, payDate))
      : rawInterest(periodOpening, rate, fraction);
    // Interest owed now. Daily simple interest adds interest left unpaid earlier (never compounded).
    const owed = roundMoney(exactInterest, input.interestRounding).plus(daily ? unpaid : ZERO);
    if (interestOnly) {
      scheduled = owed;
      interestOnlyCount++;
    }
    const regular = scheduled as Decimal;
    const payoff = balance.plus(owed);
    const final = isLast || payoff.lte(regular);
    const paid = final ? payoff : regular;
    let interest = owed;
    if (daily) {
      // Payments go to interest owed first; any shortfall stays owed, without interest on it.
      interest = Decimal.min(paid, owed);
      unpaid = owed.minus(interest);
      if (unpaid.gt(0)) negativeAmortizationPeriods.push(j + 1);
    }
    const principal = paid.minus(interest);
    if (principal.lt(0)) negativeAmortizationPeriods.push(j + 1);
    const afterScheduled = balance.minus(principal);
    // With daily simple interest, extra money pays interest still owed before principal.
    const extraToInterest = daily && !final ? Decimal.min(unpaid, heldExtra) : ZERO;
    interest = interest.plus(extraToInterest);
    unpaid = unpaid.minus(extraToInterest);
    // Extra principal never exceeds what is still owed.
    const extraApplied = final
      ? ZERO
      : Decimal.min(heldExtra.minus(extraToInterest), Decimal.max(afterScheduled, ZERO));
    let ending = afterScheduled.minus(extraApplied);

    // Recast lump sums due by this payment are paid with it; the payment is then recalculated.
    let lump = ZERO;
    let fee = ZERO;
    while (
      nextRecast < recasts.length &&
      compareIso((recasts[nextRecast] as { date: IsoDate }).date, due) <= 0
    ) {
      const r = recasts[nextRecast++] as { amount: Decimal; fee: Decimal };
      lump = lump.plus(r.amount);
      fee = fee.plus(r.fee);
    }
    // With daily simple interest, a recast lump sum also pays carried interest before principal,
    // so a lump that clears the balance never leaves unpaid interest behind.
    const lumpToInterest = daily && !final ? Decimal.min(unpaid, lump) : ZERO;
    interest = interest.plus(lumpToInterest);
    unpaid = unpaid.minus(lumpToInterest);
    const lumpApplied = final
      ? ZERO
      : Decimal.min(lump.minus(lumpToInterest), Decimal.max(ending, ZERO));
    if (lumpApplied.plus(lumpToInterest).gt(0)) {
      ending = ending.minus(lumpApplied);
      if (ending.gt(0)) recastPending = true;
    } else {
      fee = ZERO;
    }

    scheduledCount++;
    push({
      paymentNumber: j + 1,
      kind: 'scheduled',
      date: payDate,
      beginningBalance: balance,
      scheduledPayment: paid,
      additionalPayment: extraToInterest.plus(extraApplied).plus(lumpToInterest).plus(lumpApplied),
      totalPayment: paid
        .plus(extraToInterest)
        .plus(extraApplied)
        .plus(lumpToInterest)
        .plus(lumpApplied)
        .plus(fee),
      interest,
      principal: principal.plus(extraApplied).plus(lumpApplied),
      fees: fee,
      endingBalance: ending,
      ratePercent: pct(rate),
      unpaidInterest: unpaid,
      events: rowEvents,
      isFinal: final || ending.eq(0),
      includesBalloon: final && isLast && (balloon.gt(0) || input.amortizationMonths > 0),
    });
    if (daily) lastActual = payDate;
    if (final || ending.eq(0)) done = true;
  }

  const required = requiredPayment ?? ZERO;
  const regularPayment =
    mode === 'level' && override && override.gt(required) ? override : required;
  const advanced =
    events.length > 0 ||
    ioCount > 0 ||
    input.amortizationMonths > 0 ||
    tl.deferrals.size > 0 ||
    mode !== 'level' ||
    recasts.length > 0 ||
    daily;

  return {
    rows,
    regularPayment,
    requiredPayment: required,
    scheduledCount,
    extrasApplied: extras.length > 0,
    recastsApplied: recasts.length > 0,
    exactPayment: exactPayment ?? ZERO,
    openingBalance,
    capitalizedInterest,
    amortizationStart,
    dates,
    periodFractions: fractions.slice(0, n),
    annualRate: startRate,
    negativeAmortizationPeriods: [...new Set(negativeAmortizationPeriods)],
    interestOnlyCount,
    armAdjustments: adjustments,
    rateEvents: events,
    advanced,
  };
}
