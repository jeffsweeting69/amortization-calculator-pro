import { addMonths, compareIso, daysBetween, type IsoDate } from './dates';
import { expandExtras, type ExtraEvent } from './extras';
import { days30360, yearFractionParts, type YearFraction } from './daycount';
import { FREQUENCIES, paymentCount, paymentDates } from './frequency';
import { Decimal, ZERO, d, roundMoney } from './money';
import type { LoanInput } from './validation';

/** A schedule row with Decimal values, used inside the engine and by the invariant checks. */
export interface RawRow {
  /** Row index, 1-based. */
  number: number;
  /** Scheduled payment number, or null for an extra payment made on its own date. */
  paymentNumber: number | null;
  kind: 'scheduled' | 'extra';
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
  isFinal: boolean;
  includesBalloon: boolean;
}

export interface RawSchedule {
  rows: RawRow[];
  /** The scheduled payment actually used: the required payment, or a larger override. */
  regularPayment: Decimal;
  /** The payment that repays the loan over its term. */
  requiredPayment: Decimal;
  /** Scheduled (not extra-only) payments made. */
  scheduledCount: number;
  extrasApplied: boolean;
  /** Unrounded level payment the solver found. */
  exactPayment: Decimal;
  openingBalance: Decimal;
  capitalizedInterest: Decimal;
  amortizationStart: IsoDate;
  dates: IsoDate[];
  periodFractions: YearFraction[];
  annualRate: Decimal;
  negativeAmortizationPeriods: number[];
}

/** The annual note rate as a decimal fraction (6% -> 0.06). */
export function annualRate(input: LoanInput): Decimal {
  return d(input.annualRatePercent).div(100);
}

/** Fraction of a year over which interest accrues between two dates, per the accrual method. */
export function accrualFraction(input: LoanInput, from: IsoDate, to: IsoDate): YearFraction {
  switch (input.accrualMethod) {
    case 'standard':
      // Every period is exactly 1 / periods-per-year, whatever the calendar says.
      return { num: d(1), den: d(FREQUENCIES[input.frequency].periodsPerYear) };
    case 'monthly-30-360':
      return { num: d(days30360(from, to)), den: d(360) };
    case 'actual-days':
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
 * Remaining balance after all n payments of an unrounded level payment A, with the
 * balloon not yet paid. Linear in A: remainder(A) = c0 - c1 * A.
 */
function remainder(opening: Decimal, factors: Decimal[], payment: Decimal): Decimal {
  let balance = opening;
  for (const factor of factors) balance = balance.times(factor).minus(payment);
  return balance;
}

/** Builds the full amortization schedule for validated input. */
export function buildSchedule(input: LoanInput): RawSchedule {
  const rate = annualRate(input);
  const principalBorrowed = d(input.loanAmount).minus(input.downPayment);
  const openingBalance = principalBorrowed.plus(input.financedFees);
  const balloon = d(input.balloonAmount);

  // Grace period: no payments; simple interest accrues and is added to the balance at its end.
  const amortizationStart =
    input.gracePeriodMonths > 0
      ? addMonths(input.startDate, input.gracePeriodMonths)
      : input.startDate;
  const capitalizedInterest =
    input.gracePeriodMonths > 0
      ? roundMoney(
          rawInterest(
            openingBalance,
            rate,
            graceFraction(input, input.startDate, amortizationStart),
          ),
          input.interestRounding,
        )
      : ZERO;
  const amortizedBalance = openingBalance.plus(capitalizedInterest);

  const n = paymentCount(input.termMonths, input.frequency);
  const dates = paymentDates(input.firstPaymentDate, n, input.frequency);
  const periodFractions = dates.map((date, i) =>
    accrualFraction(input, i === 0 ? amortizationStart : (dates[i - 1] as IsoDate), date),
  );
  const factors = periodFractions.map((f) => d(1).plus(rawInterest(d(1), rate, f)));

  // Solve the level payment exactly: remainder is linear in the payment.
  const c0 = remainder(amortizedBalance, factors, d(0));
  const c1 = c0.minus(remainder(amortizedBalance, factors, d(1)));
  const exactPayment = c0.minus(balloon).div(c1);
  const requiredPayment = roundMoney(exactPayment, input.paymentRounding === 'up' ? 'up' : 'half-up');

  const override = input.paymentOverride !== undefined && d(input.paymentOverride).gt(0) ? d(input.paymentOverride) : null;
  const scheduledPayment = override && override.gt(requiredPayment) ? override : requiredPayment;

  const extras = expandExtras(input, dates, dates.at(-1) as IsoDate);
  let nextExtra = 0;
  const dateBased = input.accrualMethod === 'actual-days';

  const rows: RawRow[] = [];
  const negativeAmortizationPeriods: number[] = [];
  let balance = amortizedBalance;
  let cumulativeInterest = ZERO;
  let cumulativePrincipal = ZERO;
  let rowNumber = 0;
  let scheduledCount = 0;
  let done = false;

  const push = (row: Omit<RawRow, 'number' | 'cumulativeInterest' | 'cumulativePrincipal'>) => {
    cumulativeInterest = cumulativeInterest.plus(row.interest);
    cumulativePrincipal = cumulativePrincipal.plus(row.principal);
    rows.push({ ...row, number: ++rowNumber, cumulativeInterest, cumulativePrincipal });
    balance = row.endingBalance;
  };

  for (let i = 0; i < n && !done; i++) {
    const date = dates[i] as IsoDate;
    const periodStart = i === 0 ? amortizationStart : (dates[i - 1] as IsoDate);
    const fraction = periodFractions[i] as YearFraction;
    const isLast = i === n - 1;

    // Interest for the period. Period methods charge it on the balance at the start of the
    // period; the actual-days method accrues piece by piece as extra principal lands.
    const periodOpening = balance;
    let accrued = ZERO; // exact, unrounded
    let accruedFrom = periodStart;
    let heldExtra = ZERO;

    // Extras that fall due in this period.
    while (nextExtra < extras.length && !done) {
      const extra = extras[nextExtra] as ExtraEvent;
      const c = compareIso(extra.date, date);
      const inPeriod =
        input.extraApplication === 'held-until-next' ? c < 0 : c <= 0;
      if (!inPeriod) break;
      nextExtra++;
      const onItsOwnDate =
        input.extraApplication === 'principal-on-date' && compareIso(extra.date, date) < 0 && compareIso(extra.date, periodStart) > 0;
      if (!onItsOwnDate) {
        heldExtra = heldExtra.plus(extra.amount);
        continue;
      }
      // Applied directly to principal on its own date.
      if (dateBased) {
        accrued = accrued.plus(rawInterest(balance, rate, accrualFraction(input, accruedFrom, extra.date)));
        accruedFrom = extra.date;
      }
      if (extra.amount.gte(balance)) {
        // Pays the loan off between due dates: the balance plus interest accrued to this date.
        const interestToDate = dateBased
          ? roundMoney(accrued, input.interestRounding)
          : roundMoney(
              rawInterest(periodOpening, rate, fraction)
                .times(daysBetween(periodStart, extra.date))
                .div(Math.max(1, daysBetween(periodStart, date))),
              input.interestRounding,
            );
        const payment = balance.plus(interestToDate);
        push({
          paymentNumber: null,
          kind: 'extra',
          date: extra.date,
          beginningBalance: balance,
          scheduledPayment: ZERO,
          additionalPayment: payment,
          totalPayment: payment,
          interest: interestToDate,
          principal: balance,
          fees: ZERO,
          endingBalance: ZERO,
          isFinal: true,
          includesBalloon: false,
        });
        done = true;
        break;
      }
      push({
        paymentNumber: null,
        kind: 'extra',
        date: extra.date,
        beginningBalance: balance,
        scheduledPayment: ZERO,
        additionalPayment: extra.amount,
        totalPayment: extra.amount,
        interest: ZERO,
        principal: extra.amount,
        fees: ZERO,
        endingBalance: balance.minus(extra.amount),
        isFinal: false,
        includesBalloon: false,
      });
    }
    if (done) break;

    const exactInterest = dateBased
      ? accrued.plus(rawInterest(balance, rate, accrualFraction(input, accruedFrom, date)))
      : rawInterest(periodOpening, rate, fraction);
    const interest = roundMoney(exactInterest, input.interestRounding);
    const payoff = balance.plus(interest);
    const final = isLast || payoff.lte(scheduledPayment);
    const payment = final ? payoff : scheduledPayment;
    const principal = payment.minus(interest);
    if (principal.lt(0)) negativeAmortizationPeriods.push(i + 1);
    const afterScheduled = balance.minus(principal);
    // Extra principal never exceeds what is still owed.
    const extraApplied = final ? ZERO : Decimal.min(heldExtra, Decimal.max(afterScheduled, ZERO));
    const ending = afterScheduled.minus(extraApplied);
    scheduledCount++;
    push({
      paymentNumber: i + 1,
      kind: 'scheduled',
      date,
      beginningBalance: balance,
      scheduledPayment: payment,
      additionalPayment: extraApplied,
      totalPayment: payment.plus(extraApplied),
      interest,
      principal: principal.plus(extraApplied),
      fees: ZERO,
      endingBalance: ending,
      isFinal: final || ending.eq(0),
      includesBalloon: final && isLast && balloon.gt(0),
    });
    if (final || ending.eq(0)) done = true;
  }

  return {
    rows,
    regularPayment: scheduledPayment,
    requiredPayment,
    scheduledCount,
    extrasApplied: extras.length > 0,
    exactPayment,
    openingBalance,
    capitalizedInterest,
    amortizationStart,
    dates,
    periodFractions,
    annualRate: rate,
    negativeAmortizationPeriods,
  };
}
