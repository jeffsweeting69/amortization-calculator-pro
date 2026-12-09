import { computeApr } from './apr';
import { DAY_COUNT_LABELS } from './daycount';
import { FREQUENCIES } from './frequency';
import { checkInvariants } from './invariants';
import { ZERO, d, money, sum, type Decimal } from './money';
import { buildSchedule, type RawRow } from './schedule';
import type { LoanComparison, LoanResult, Methodology, PaymentBreakdown, ScheduleRow } from './types';
import { addMonths, compareIso, daysBetween, type IsoDate } from './dates';
import { parseLoanInput, type ExtraApplication, type FieldError, type LoanInput } from './validation';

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
    paymentNumber: r.paymentNumber,
    kind: r.kind,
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
export function calculateValidated(
  input: LoanInput,
  options: { skipComparison?: boolean } = {},
): LoanResult {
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

  // APR describes the contract: computed without extra payments or a voluntary larger payment.
  const voluntary = schedule.extrasApplied || !schedule.regularPayment.eq(schedule.requiredPayment);
  const contractInput = voluntary ? withoutVoluntaryPayments(input) : input;
  const contractRows = voluntary ? buildSchedule(contractInput).rows : rows;
  const apr = computeApr({
    amountFinanced,
    advanceDate: input.startDate,
    frequency: input.frequency,
    payments: contractRows.map((r) => ({ date: r.date, amount: r.totalPayment })),
  });
  const totalExtraPayments = sum(rows.map((r) => r.additionalPayment));
  const scheduledRows = rows.filter((r) => r.kind === 'scheduled');

  const assumptions: string[] = [
    "All figures are modeled estimates, not lender data. Your lender's statements are the record.",
    `Payments are due ${freq.label.toLowerCase()}, ${scheduledRows.length} in total, starting ${input.firstPaymentDate}.`,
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
  if (!schedule.regularPayment.eq(schedule.requiredPayment)) {
    assumptions.push(
      `You pay ${money(schedule.regularPayment)} each period instead of the required ${money(schedule.requiredPayment)}; the difference goes to principal.`,
    );
  }
  if (schedule.extrasApplied) {
    assumptions.push(EXTRA_RULE_TEXT[input.extraApplication]);
    assumptions.push(
      'Extra payments reduce principal and shorten the loan; the regular payment stays the same. APR is computed on the contract schedule without extra payments.',
    );
  }

  const warnings: string[] = [];
  if (schedule.negativeAmortizationPeriods.length > 0) {
    warnings.push(
      `The payment does not cover the interest in ${schedule.negativeAmortizationPeriods.length} period(s), so the balance grows in those periods (negative amortization).`,
    );
  }
  if (!voluntary && rows.length < schedule.dates.length) {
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

  const result: LoanResult = {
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
      requiredPayment: money(schedule.requiredPayment),
      numberOfPayments: scheduledRows.length,
      scheduledNumberOfPayments: schedule.dates.length,
      firstPayment: breakdown(first),
      finalPayment: breakdown(last),
      balloonAmount: money(d(input.balloonAmount)),
      totalExtraPayments: money(totalExtraPayments),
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
  if (voluntary && !options.skipComparison) {
    const original = calculateValidated(contractInput, { skipComparison: true });
    result.extraPaymentComparison = compareResults(original, result);
  }
  return result;
}

const EXTRA_RULE_TEXT: Record<ExtraApplication, string> = {
  'with-scheduled-payment':
    'Extra payments are applied to principal together with the scheduled payment due on or after their date.',
  'principal-on-date':
    'Extra payments are applied to principal on the day they are made. With the standard and 30/360 methods the lower balance reduces interest from the next period; with the actual-days method it reduces interest from that day.',
  'held-until-next':
    'Extra payments are held by the lender and applied to principal at the next scheduled payment after the day they are made.',
};

/** The same loan as written in the contract: no extra payments, the required payment. */
export function withoutVoluntaryPayments(input: LoanInput): LoanInput {
  return { ...input, recurringExtras: [], oneTimeExtras: [], paymentOverride: undefined };
}

/** Whole months and days from `from` to `to` (negative when `to` is earlier). */
function monthsAndDays(from: IsoDate, to: IsoDate): { months: number; days: number } {
  if (compareIso(to, from) < 0) {
    const r = monthsAndDays(to, from);
    return { months: -r.months, days: -r.days };
  }
  let months = 0;
  while (compareIso(addMonths(from, months + 1), to) <= 0) months++;
  return { months, days: daysBetween(addMonths(from, months), to) };
}

/** Compares an original loan with a changed version of it (extra payments, new frequency...). */
export function compareResults(original: LoanResult, changed: LoanResult): LoanComparison {
  const a = original.summary;
  const b = changed.summary;
  return {
    originalPayoffDate: a.payoffDate,
    newPayoffDate: b.payoffDate,
    originalTotalInterest: a.totalInterest,
    newTotalInterest: b.totalInterest,
    interestSaved: money(d(a.totalInterest).minus(b.totalInterest)),
    originalNumberOfPayments: a.numberOfPayments,
    newNumberOfPayments: b.numberOfPayments,
    paymentsEliminated: a.numberOfPayments - b.numberOfPayments,
    timeSaved: monthsAndDays(b.payoffDate, a.payoffDate),
    originalLoanCost: a.totalLoanCost,
    newLoanCost: b.totalLoanCost,
    costSaved: money(d(a.totalLoanCost).minus(b.totalLoanCost)),
    totalExtraPayments: b.totalExtraPayments,
  };
}

export type CalculationOutcome =
  { ok: true; result: LoanResult } | { ok: false; errors: FieldError[] };

/** Validates raw input and calculates. The single entry point the UI and reports use. */
export function calculateLoan(raw: unknown): CalculationOutcome {
  const parsed = parseLoanInput(raw);
  if (!parsed.ok) return parsed;
  const result = calculateValidated(parsed.input);
  const override = parsed.input.paymentOverride;
  if (override !== undefined && d(override).gt(0) && d(override).lt(result.summary.requiredPayment)) {
    return {
      ok: false,
      errors: [
        {
          field: 'paymentOverride',
          message: `Payment must be at least ${result.summary.requiredPayment}, the amount that repays the loan on schedule`,
        },
      ],
    };
  }
  return { ok: true, result };
}

/** Balance remaining after scheduled payment number N (0 = before any payment). */
export function balanceAfterPayment(result: LoanResult, paymentNumber: number): string {
  if (paymentNumber <= 0) return result.schedule[0]?.beginningBalance ?? money(ZERO);
  const row = result.schedule.find((r) => r.paymentNumber === paymentNumber);
  return row?.endingBalance ?? money(ZERO);
}

/** Balance remaining on a date: after every payment made on or before it. */
export function balanceOnDate(result: LoanResult, date: string): string {
  const paid = result.schedule.filter((r) => r.date <= date);
  return paid.at(-1)?.endingBalance ?? result.schedule[0]?.beginningBalance ?? money(ZERO);
}
