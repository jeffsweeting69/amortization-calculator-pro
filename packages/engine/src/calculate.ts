import { computeApr } from './apr';
import { DAY_COUNT_LABELS } from './daycount';
import { FREQUENCIES } from './frequency';
import { checkInvariants } from './invariants';
import { ZERO, d, money, sum, type Decimal } from './money';
import { buildSchedule, type RawRow } from './schedule';
import type { LoanResult, Methodology, PaymentBreakdown, ScheduleRow } from './types';
import { parseLoanInput, type FieldError, type LoanInput } from './validation';

export const ENGINE_VERSION = '0.1.0';

const METHOD_TEXT: Record<LoanInput['accrualMethod'], { label: string; description: string }> = {
  standard: {
    label: 'Standard fixed-rate amortization',
    description:
      'Each period charges the annual rate divided by the number of payments per year on the balance, regardless of the number of days in the period.',
  },
  'monthly-30-360': {
    label: 'Monthly interest accrual (30/360)',
    description:
      'Interest accrues on a 30-day-month, 360-day-year basis between payment dates, so a long or short first period changes the first interest charge.',
  },
  'actual-days': {
    label: 'Actual-days interest accrual',
    description:
      'Interest accrues for the actual number of days between scheduled payment dates using the chosen day-count convention.',
  },
};

function serializeRow(r: RawRow): ScheduleRow {
  return {
    number: r.number,
    date: r.date,
    beginningBalance: money(r.beginningBalance),
    scheduledPayment: money(r.scheduledPayment),
    additionalPayment: money(r.additionalPayment),
    totalPayment: money(r.totalPayment),
    interest: money(r.interest),
    principal: money(r.principal),
    fees: money(r.fees),
    endingBalance: money(r.endingBalance),
    cumulativeInterest: money(r.cumulativeInterest),
    cumulativePrincipal: money(r.cumulativePrincipal),
    isFinal: r.isFinal,
    includesBalloon: r.includesBalloon,
  };
}

function breakdown(r: RawRow): PaymentBreakdown {
  return {
    date: r.date,
    payment: money(r.totalPayment),
    principal: money(r.principal),
    interest: money(r.interest),
    fees: money(r.fees),
  };
}

function percent(value: Decimal | number, places: number): string {
  return d(value).toFixed(places);
}

/** Runs a full loan calculation on validated input. Pure: the input is never modified. */
export function calculateValidated(input: LoanInput): LoanResult {
  const schedule = buildSchedule(input);
  const rows = schedule.rows;
  const first = rows[0] as RawRow;
  const last = rows.at(-1) as RawRow;
  const freq = FREQUENCIES[input.frequency];

  const principalBorrowed = d(input.loanAmount).minus(input.downPayment);
  const originationFees = d(input.originationFees);
  const financedFees = d(input.financedFees);
  const totalFees = originationFees.plus(financedFees);
  const totalPayments = sum(rows.map((r) => r.totalPayment));
  const rowInterest = sum(rows.map((r) => r.interest));
  const totalInterest = rowInterest.plus(schedule.capitalizedInterest);
  const totalLoanCost = totalPayments.plus(originationFees);
  const amountFinanced = principalBorrowed.minus(originationFees);

  const apr = computeApr({
    amountFinanced,
    advanceDate: input.startDate,
    frequency: input.frequency,
    payments: rows.map((r) => ({ date: r.date, amount: r.totalPayment })),
  });

  const assumptions: string[] = [
    "All figures are modeled estimates, not lender data. Your lender's statements are the record.",
    `Payments are due ${freq.label.toLowerCase()}, ${rows.length} in total, starting ${input.firstPaymentDate}.`,
    'Each payment is applied to interest first, then to principal.',
    `Interest is rounded to the cent each period (${input.interestRounding}); the regular payment is rounded ${input.paymentRounding === 'up' ? 'up' : 'to the nearest cent'}; the final payment is adjusted so the balance ends at exactly zero.`,
    'APR is computed with the actuarial method of Regulation Z, Appendix J, treating fees paid at closing and financed fees as prepaid finance charges.',
  ];
  if (input.accrualMethod === 'standard') {
    assumptions.push(
      'Odd days between the start date and one period before the first payment are not charged. Lenders usually collect them as prepaid interest at closing.',
    );
  }
  if (input.gracePeriodMonths > 0) {
    assumptions.push(
      `No payments are due for the first ${input.gracePeriodMonths} months. Interest accrues on the balance during that time and is added to it when the grace period ends.`,
    );
  }
  if (d(input.balloonAmount).gt(0)) {
    assumptions.push('The balloon is paid together with the last scheduled payment.');
  }

  const warnings: string[] = [];
  if (schedule.negativeAmortizationPeriods.length > 0) {
    warnings.push(
      `The payment does not cover the interest in ${schedule.negativeAmortizationPeriods.length} period(s), so the balance grows in those periods (negative amortization).`,
    );
  }
  if (rows.length < schedule.dates.length) {
    warnings.push(
      `Because the payment is rounded up, the loan is paid off after ${rows.length} payments instead of ${schedule.dates.length}.`,
    );
  }
  const stated =
    input.statedAprPercent !== undefined && d(input.statedAprPercent).gt(0)
      ? d(input.statedAprPercent)
      : null;
  if (stated && apr !== null && stated.minus(apr).abs().gt(0.125)) {
    warnings.push(
      `The APR you entered (${stated.toFixed(3)}%) differs from the computed APR (${apr.toFixed(3)}%) by more than 0.125 percentage points. The lender may include fees or dates not entered here.`,
    );
  }

  const methodology: Methodology = {
    accrualMethod: input.accrualMethod,
    label: METHOD_TEXT[input.accrualMethod].label,
    description: METHOD_TEXT[input.accrualMethod].description,
    frequency: input.frequency,
    periodsPerYear: freq.periodsPerYear,
    dayCount:
      input.accrualMethod === 'actual-days'
        ? input.dayCount
        : input.accrualMethod === 'monthly-30-360'
          ? '30/360'
          : null,
    periodicRatePercent:
      input.accrualMethod === 'standard'
        ? d(input.annualRatePercent).div(freq.periodsPerYear).toSignificantDigits(10).toString()
        : null,
    interestRounding: input.interestRounding,
    paymentRounding: input.paymentRounding,
    aprMethod: 'Regulation Z, Appendix J actuarial method',
    assumptions,
    warnings,
  };
  if (methodology.dayCount) {
    methodology.description += ` Day count: ${DAY_COUNT_LABELS[methodology.dayCount]}.`;
  }

  const invariants = checkInvariants(schedule, schedule.regularPayment);

  return {
    input,
    summary: {
      principalBorrowed: money(principalBorrowed),
      downPayment: money(d(input.downPayment)),
      financedFees: money(financedFees),
      originationFees: money(originationFees),
      totalFees: money(totalFees),
      capitalizedInterest: money(schedule.capitalizedInterest),
      openingBalance: money(schedule.openingBalance),
      regularPayment: money(schedule.regularPayment),
      numberOfPayments: rows.length,
      scheduledNumberOfPayments: schedule.dates.length,
      firstPayment: breakdown(first),
      finalPayment: breakdown(last),
      balloonAmount: money(d(input.balloonAmount)),
      payoffDate: last.date,
      totalPrincipal: money(schedule.openingBalance),
      totalInterest: money(totalInterest),
      totalPayments: money(totalPayments),
      totalLoanCost: money(totalLoanCost),
      totalCostWithDownPayment: money(totalLoanCost.plus(input.downPayment)),
      amountFinanced: money(amountFinanced),
      financeCharge: money(totalInterest.plus(totalFees)),
      noteRatePercent: percent(d(input.annualRatePercent), 3),
      aprPercent: apr === null ? null : percent(apr, 3),
      statedAprPercent: stated ? percent(stated, 3) : null,
    },
    schedule: rows.map(serializeRow),
    methodology,
    invariants,
    valid: invariants.every((c) => c.passed),
    dataKind: 'modeled-estimate',
    engineVersion: ENGINE_VERSION,
  };
}

export type CalculationOutcome =
  { ok: true; result: LoanResult } | { ok: false; errors: FieldError[] };

/** Validates raw input and calculates. The single entry point the UI and reports use. */
export function calculateLoan(raw: unknown): CalculationOutcome {
  const parsed = parseLoanInput(raw);
  if (!parsed.ok) return parsed;
  return { ok: true, result: calculateValidated(parsed.input) };
}

/** Balance remaining after a given payment number (0 = before any payment). */
export function balanceAfterPayment(result: LoanResult, paymentNumber: number): string {
  if (paymentNumber <= 0) return result.schedule[0]?.beginningBalance ?? money(ZERO);
  const row = result.schedule[Math.min(paymentNumber, result.schedule.length) - 1];
  return row?.endingBalance ?? money(ZERO);
}

/** Balance remaining on a date: after every payment due on or before it. */
export function balanceOnDate(result: LoanResult, date: string): string {
  const paid = result.schedule.filter((r) => r.date <= date).length;
  return balanceAfterPayment(result, paid);
}
