import { addMonths, type IsoDate } from './dates';
import { days30360, yearFractionParts, type YearFraction } from './daycount';
import { FREQUENCIES, paymentCount, paymentDates } from './frequency';
import { Decimal, ZERO, d, roundMoney } from './money';
import type { LoanInput } from './validation';

/** A schedule row with Decimal values, used inside the engine and by the invariant checks. */
export interface RawRow {
  number: number;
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
  regularPayment: Decimal;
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
  const regularPayment = roundMoney(
    exactPayment,
    input.paymentRounding === 'up' ? 'up' : 'half-up',
  );

  const rows: RawRow[] = [];
  const negativeAmortizationPeriods: number[] = [];
  let balance = amortizedBalance;
  let cumulativeInterest = ZERO;
  let cumulativePrincipal = ZERO;

  for (let i = 0; i < n; i++) {
    const date = dates[i] as IsoDate;
    const fraction = periodFractions[i] as YearFraction;
    const interest = roundMoney(rawInterest(balance, rate, fraction), input.interestRounding);
    const payoff = balance.plus(interest);
    const isLast = i === n - 1;
    // The final payment (or an earlier one that would overpay) clears the balance exactly.
    const final = isLast || payoff.lte(regularPayment);
    const payment = final ? payoff : regularPayment;
    const principal = payment.minus(interest);
    if (principal.lt(0)) negativeAmortizationPeriods.push(i + 1);
    const ending = balance.minus(principal);
    cumulativeInterest = cumulativeInterest.plus(interest);
    cumulativePrincipal = cumulativePrincipal.plus(principal);
    rows.push({
      number: i + 1,
      date,
      beginningBalance: balance,
      scheduledPayment: payment,
      additionalPayment: ZERO,
      totalPayment: payment,
      interest,
      principal,
      fees: ZERO,
      endingBalance: ending,
      cumulativeInterest,
      cumulativePrincipal,
      isFinal: final,
      includesBalloon: final && isLast && balloon.gt(0),
    });
    balance = ending;
    if (final) break;
  }

  return {
    rows,
    regularPayment,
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
