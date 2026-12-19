import { z } from 'zod';
import { addMonths, compareIso, isValidIso } from './dates';
import { FREQUENCIES, isMonthBased, paymentCount, type Frequency } from './frequency';
import { d } from './money';
import { buildTimeline } from './timeline';

const DECIMAL = /^-?\d+(\.\d+)?$/;

/** A non-negative decimal amount given as a string or number. Normalized to a string. */
const amount = (label: string) =>
  z
    .union([z.string(), z.number()])
    .transform((v) =>
      String(v)
        .trim()
        .replace(/[,$\s]/g, ''),
    )
    .refine((v) => v === '' || DECIMAL.test(v), { message: `${label} must be a number` })
    .transform((v) => (v === '' ? '0' : v))
    .refine((v) => d(v).gte(0), { message: `${label} cannot be negative` });

const percent = (label: string) =>
  amount(label).refine((v) => d(v).lte(100), { message: `${label} must be 100% or less` });

const isoDate = (label: string) =>
  z.string().refine(isValidIso, { message: `${label} must be a valid date (YYYY-MM-DD)` });

export const LOAN_TYPES = [
  'mortgage',
  'auto',
  'personal',
  'student',
  'business',
  'home-equity',
  'fixed-installment',
  'custom',
] as const;
export type LoanType = (typeof LOAN_TYPES)[number];

export const ACCRUAL_METHODS = [
  'standard',
  'monthly-30-360',
  'actual-days',
  'daily-simple',
] as const;
export type AccrualMethod = (typeof ACCRUAL_METHODS)[number];

const frequencyKeys = Object.keys(FREQUENCIES) as [Frequency, ...Frequency[]];

/** How extra principal is applied (spec section 8). */
export const EXTRA_APPLICATIONS = [
  'with-scheduled-payment',
  'principal-on-date',
  'held-until-next',
] as const;
export type ExtraApplication = (typeof EXTRA_APPLICATIONS)[number];

/** How often a recurring extra payment is made. 'per-payment' adds it to every scheduled payment. */
export const EXTRA_FREQUENCIES = ['per-payment', ...frequencyKeys] as const;
export type ExtraFrequency = (typeof EXTRA_FREQUENCIES)[number];

const recurringExtraSchema = z.object({
  amount: amount('Extra payment'),
  frequency: z.enum(EXTRA_FREQUENCIES).default('per-payment'),
  startDate: isoDate('Extra payment start date'),
  endDate: isoDate('Extra payment end date').optional(),
  /** Raise the extra once a year, by a fixed amount or a percentage. */
  increaseKind: z.enum(['none', 'amount', 'percent']).default('none'),
  increaseValue: amount('Yearly increase').default('0'),
});

/** A change of the note rate, effective for interest that accrues from its date. */
const rateChangeSchema = z.object({
  date: isoDate('Rate change date'),
  ratePercent: percent('New rate'),
});

/**
 * An adjustable-rate mortgage: fixed for an initial period, then the index plus the margin,
 * rounded to a step and held within the caps. Future index values are the user's assumption.
 */
const armSchema = z.object({
  initialFixedMonths: z
    .number()
    .int()
    .min(1, 'Initial fixed period must be at least 1 month')
    .max(360),
  adjustEveryMonths: z.number().int().min(1, 'Adjustment period must be at least 1 month').max(120),
  indexPercent: percent('Index rate'),
  /** Later index values the user expects, each effective from its date. */
  indexChanges: z
    .array(z.object({ date: isoDate('Index change date'), indexPercent: percent('Index rate') }))
    .max(60)
    .default([]),
  marginPercent: percent('Margin'),
  initialCapPercent: percent('First adjustment cap').default('2'),
  periodicCapPercent: percent('Periodic adjustment cap').default('1'),
  lifetimeCapPercent: percent('Lifetime cap').default('5'),
  /** Lowest rate the loan can reach. Defaults to the margin. */
  floorPercent: percent('Rate floor').optional(),
  /** New rates are rounded to the nearest multiple of this step (0 for no rounding). */
  roundingStepPercent: percent('Rounding step').default('0.125'),
});

/** A payment pause: payments due on or after the start move back by the given months. */
const deferralSchema = z.object({
  startDate: isoDate('Deferment start date'),
  months: z
    .number()
    .int()
    .min(1, 'Deferment must be at least 1 month')
    .max(60, 'Deferment cannot exceed 60 months'),
  /** Interest during the pause is added to the balance, or forgiven (for example a subsidized loan). */
  interest: z.enum(['capitalize', 'waive']).default('capitalize'),
});

/** Payment option ARM style loan: a low start payment that can leave interest unpaid. */
const negativeAmortizationSchema = z.object({
  startPayment: amount('Starting payment'),
  /** Each year the payment can rise by at most this much, unless a recast applies. */
  paymentIncreaseCapPercent: percent('Yearly payment increase cap').default('7.5'),
  /** If the balance passes this share of the original balance, the payment is recast. */
  balanceCapPercent: amount('Balance cap').default('110'),
  /** The payment is recast to fully repay the loan at least this often. */
  recastEveryMonths: z.number().int().min(12).max(120).default(60),
});

/** From payment number `fromPayment` on, the scheduled payment is `amount`. */
const paymentStepSchema = z.object({
  fromPayment: z.number().int().min(1, 'Payment number must be at least 1'),
  amount: amount('Step payment'),
});

/** A lump sum toward principal, after which the lender recalculates the payment. */
const recastSchema = z.object({
  date: isoDate('Recast date'),
  amount: amount('Recast lump sum'),
  fee: amount('Recast fee').default('0'),
});

/** Daily simple interest: a payment made on a date other than its due date. */
const paymentDateChangeSchema = z.object({
  paymentNumber: z.number().int().min(1),
  date: isoDate('Payment date'),
});

const oneTimeExtraSchema = z.object({
  date: isoDate('Lump sum date'),
  amount: amount('Lump sum'),
});

export const loanInputSchema = z
  .object({
    name: z.string().max(80).default(''),
    loanType: z.enum(LOAN_TYPES).default('fixed-installment'),
    /** Price or original amount before any down payment. */
    loanAmount: amount('Loan amount'),
    downPayment: amount('Down payment').default('0'),
    /** Note (contract) interest rate, annual percent. */
    annualRatePercent: percent('Interest rate'),
    /** APR the lender quoted, if known. Shown beside the computed APR; never used in the math. */
    statedAprPercent: percent('Quoted APR').optional(),
    termMonths: z
      .number()
      .int()
      .min(1, 'Term must be at least 1 month')
      .max(600, 'Term cannot exceed 50 years'),
    startDate: isoDate('Loan start date'),
    firstPaymentDate: isoDate('First payment date'),
    frequency: z.enum(frequencyKeys).default('monthly'),
    /** Fees paid in cash at closing (prepaid finance charges). */
    originationFees: amount('Origination fees').default('0'),
    /** Fees added to the loan balance. */
    financedFees: amount('Financed fees').default('0'),
    /**
     * Third-party closing costs paid in cash (title, appraisal, recording and the like). Part of the
     * cost of the loan, but not a finance charge under Regulation Z, so they stay out of the APR.
     */
    closingCosts: amount('Closing costs').default('0'),
    /** Lump sum due with the last payment. 0 means a fully amortizing loan. */
    balloonAmount: amount('Balloon payment').default('0'),
    /** Months after the start date with no payments due; interest accrues and is added to the balance. */
    gracePeriodMonths: z
      .number()
      .int()
      .min(0)
      .max(120, 'Grace period cannot exceed 120 months')
      .default(0),
    accrualMethod: z.enum(ACCRUAL_METHODS).default('standard'),
    /** Used only by the actual-days accrual method. */
    dayCount: z.enum(['30/360', 'actual/365', 'actual/360', 'actual/actual']).default('actual/365'),
    /** How each period's interest is rounded to the cent. */
    interestRounding: z.enum(['half-up', 'half-even', 'up', 'down']).default('half-up'),
    /** How the regular payment is rounded to the cent. */
    paymentRounding: z.enum(['nearest', 'up']).default('nearest'),
    /** A larger fixed payment the borrower chooses to make instead of the required one. */
    paymentOverride: amount('Payment amount').optional(),
    extraApplication: z.enum(EXTRA_APPLICATIONS).default('with-scheduled-payment'),
    recurringExtras: z
      .array(recurringExtraSchema)
      .max(10, 'Up to 10 recurring extra payments')
      .default([]),
    oneTimeExtras: z.array(oneTimeExtraSchema).max(240, 'Up to 240 lump sums').default([]),
    /* Phase 3: advanced loan structures. All optional; none changes a plain loan. */
    rateChanges: z.array(rateChangeSchema).max(120, 'Up to 120 rate changes').default([]),
    /** At a rate change, recalculate the payment to repay on time, or keep it and let the term move. */
    rateChangePayment: z.enum(['recalculate', 'keep']).default('recalculate'),
    arm: armSchema.optional(),
    /** Months of interest-only payments at the start of the term. */
    interestOnlyMonths: z.number().int().min(0).max(360).default(0),
    /** Balloon loans: payments as if repaid over this many months; the rest is due at the end of the term. */
    amortizationMonths: z.number().int().min(0).max(600).default(0),
    deferrals: z.array(deferralSchema).max(10, 'Up to 10 deferments').default([]),
    negativeAmortization: negativeAmortizationSchema.optional(),
    paymentSteps: z.array(paymentStepSchema).max(60, 'Up to 60 payment changes').default([]),
    recasts: z.array(recastSchema).max(10, 'Up to 10 recasts').default([]),
    paymentDateChanges: z.array(paymentDateChangeSchema).max(600).default([]),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });

    if (!isValidIso(v.startDate) || !isValidIso(v.firstPaymentDate)) return;
    const amounts = [
      v.loanAmount,
      v.downPayment,
      v.originationFees,
      v.financedFees,
      v.closingCosts,
      v.balloonAmount,
    ];
    if (!amounts.every((a) => DECIMAL.test(a))) return; // Field-level errors already reported.

    const principal = d(v.loanAmount).minus(v.downPayment);
    if (d(v.loanAmount).lte(0)) issue('loanAmount', 'Loan amount must be greater than zero');
    else if (principal.lte(0))
      issue('downPayment', 'Down payment must be less than the loan amount');
    if (d(v.originationFees).gte(principal) && principal.gt(0)) {
      issue('originationFees', 'Fees paid at closing must be less than the amount borrowed');
    }
    if (d(v.balloonAmount).gt(0) && d(v.balloonAmount).gte(principal.plus(v.financedFees))) {
      issue('balloonAmount', 'Balloon payment must be less than the amount borrowed');
    }

    const paymentsStart =
      v.gracePeriodMonths > 0 ? addMonths(v.startDate, v.gracePeriodMonths) : v.startDate;
    if (compareIso(v.firstPaymentDate, paymentsStart) <= 0) {
      issue(
        'firstPaymentDate',
        v.gracePeriodMonths > 0
          ? 'First payment must be after the grace period ends'
          : 'First payment must be after the loan start date',
      );
    }
    if (compareIso(v.firstPaymentDate, addMonths(paymentsStart, 13)) > 0) {
      issue(
        'firstPaymentDate',
        'First payment must be within 13 months of the start (or grace end)',
      );
    }
    if (paymentCount(v.termMonths, v.frequency) < 1) {
      issue('termMonths', 'Term is too short for this payment frequency');
    }
    v.recurringExtras.forEach((x, i) => {
      if (
        x.endDate &&
        isValidIso(x.endDate) &&
        isValidIso(x.startDate) &&
        compareIso(x.endDate, x.startDate) < 0
      ) {
        issue(`recurringExtras.${i}.endDate`, 'End date must be on or after the start date');
      }
      if (
        x.increaseKind === 'percent' &&
        DECIMAL.test(x.increaseValue) &&
        d(x.increaseValue).gt(100)
      ) {
        issue(`recurringExtras.${i}.increaseValue`, 'Yearly increase must be 100% or less');
      }
    });
    validateAdvanced(v, issue);
    if (v.accrualMethod === 'monthly-30-360' && !isMonthBased(v.frequency)) {
      issue(
        'accrualMethod',
        'Monthly 30/360 accrual needs a monthly, quarterly, semiannual or annual schedule',
      );
    }
  });

type Issue = (path: string, message: string) => void;

/** Rules for the Phase 3 structures: which combinations make sense, and dates that fit the loan. */
function validateAdvanced(v: z.output<typeof loanInputSchema>, issue: Issue) {
  const n = paymentCount(v.termMonths, v.frequency);
  const monthly = v.frequency === 'monthly';
  const daily = v.accrualMethod === 'daily-simple';
  const paymentsStart =
    v.gracePeriodMonths > 0 ? addMonths(v.startDate, v.gracePeriodMonths) : v.startDate;

  if (daily && v.dayCount === '30/360')
    issue(
      'dayCount',
      'Daily simple interest counts actual days: choose Actual/365, Actual/360 or Actual/Actual',
    );

  if (v.interestOnlyMonths > 0) {
    if (v.interestOnlyMonths >= v.termMonths)
      issue('interestOnlyMonths', 'The interest-only period must be shorter than the term');
    else if (Math.round((v.interestOnlyMonths * FREQUENCIES[v.frequency].periodsPerYear) / 12) < 1)
      issue('interestOnlyMonths', 'The interest-only period is shorter than one payment period');
  }

  if (v.amortizationMonths > 0) {
    if (v.amortizationMonths <= v.termMonths)
      issue(
        'amortizationMonths',
        'The amortization period must be longer than the term; the balloon is due at the end of the term',
      );
    if (DECIMAL.test(v.balloonAmount) && d(v.balloonAmount).gt(0))
      issue('balloonAmount', 'Enter a balloon amount or an amortization period, not both');
  }

  v.rateChanges.forEach((c, i) => {
    if (isValidIso(c.date) && compareIso(c.date, paymentsStart) <= 0)
      issue(
        `rateChanges.${i}.date`,
        'Rate changes must come after the loan starts (and after any grace period)',
      );
  });

  if (v.arm) {
    if (!monthly) issue('frequency', 'Adjustable-rate loans here use monthly payments');
    if (v.rateChanges.length)
      issue('rateChanges', 'Use either an adjustable rate or rate changes you enter, not both');
    if (v.arm.initialFixedMonths >= v.termMonths)
      issue('arm.initialFixedMonths', 'The fixed period must be shorter than the term');
    v.arm.indexChanges.forEach((c, i) => {
      if (isValidIso(c.date) && compareIso(c.date, v.startDate) <= 0)
        issue(`arm.indexChanges.${i}.date`, 'Index changes must come after the loan starts');
    });
  }

  const na = v.negativeAmortization;
  if (na) {
    if (!monthly) issue('frequency', 'Negative amortization loans here use monthly payments');
    if (daily)
      issue(
        'accrualMethod',
        'Negative amortization adds unpaid interest to the balance; daily simple interest never does',
      );
    if (v.interestOnlyMonths > 0)
      issue(
        'interestOnlyMonths',
        'Choose interest-only or a negative amortization payment, not both',
      );
    if (v.paymentSteps.length)
      issue(
        'paymentSteps',
        'Payment changes you set cannot be combined with a negative amortization payment',
      );
    if (v.recasts.length)
      issue('recasts', 'Recasts are built into the negative amortization payment rules');
    if (DECIMAL.test(na.startPayment) && d(na.startPayment).lte(0))
      issue('negativeAmortization.startPayment', 'Starting payment must be greater than zero');
    if (
      DECIMAL.test(na.balanceCapPercent) &&
      (d(na.balanceCapPercent).lt(100) || d(na.balanceCapPercent).gt(200))
    )
      issue('negativeAmortization.balanceCapPercent', 'Balance cap must be between 100% and 200%');
  }

  let lastStep = 0;
  v.paymentSteps.forEach((s, i) => {
    if (s.fromPayment > n)
      issue(`paymentSteps.${i}.fromPayment`, `The loan has only ${n} payments`);
    if (s.fromPayment <= lastStep)
      issue(
        `paymentSteps.${i}.fromPayment`,
        'Payment changes must be in order, one per payment number',
      );
    if (DECIMAL.test(s.amount) && d(s.amount).lte(0))
      issue(`paymentSteps.${i}.amount`, 'Payment must be greater than zero');
    lastStep = s.fromPayment;
  });
  if (v.paymentSteps.length && v.interestOnlyMonths > 0)
    issue(
      'paymentSteps',
      'Payment changes you set cannot be combined with an interest-only period',
    );
  if (v.paymentSteps.length && v.recasts.length)
    issue('recasts', 'Recasts need a calculated payment; remove the payment changes you set');

  v.recasts.forEach((r, i) => {
    if (isValidIso(r.date) && compareIso(r.date, v.startDate) <= 0)
      issue(`recasts.${i}.date`, 'Recast date must be after the loan starts');
    if (DECIMAL.test(r.amount) && d(r.amount).lte(0))
      issue(`recasts.${i}.amount`, 'Lump sum must be greater than zero');
  });

  v.deferrals.forEach((x, i) => {
    if (isValidIso(x.startDate) && compareIso(x.startDate, v.startDate) <= 0)
      issue(`deferrals.${i}.startDate`, 'Deferment must start after the loan starts');
  });
  if (v.deferrals.length && v.deferrals.every((x) => isValidIso(x.startDate))) {
    const unused = buildTimeline(v).unusedDeferrals;
    unused.forEach((i) =>
      issue(`deferrals.${i}.startDate`, 'Deferment starts after the last payment'),
    );
  }

  if (v.paymentDateChanges.length) {
    if (!daily)
      issue(
        'paymentDateChanges',
        'Paying on other dates changes interest only with daily simple interest',
      );
    if (v.deferrals.length)
      issue('paymentDateChanges', 'Payment dates cannot be changed on a loan with deferments');
    if (v.extraApplication === 'principal-on-date')
      issue(
        'extraApplication',
        'With changed payment dates, extra payments go with the scheduled payment',
      );
    if (v.paymentDateChanges.every((c) => isValidIso(c.date))) {
      const due = buildTimeline(v).dates;
      const actual = due.slice(0, n);
      const seen = new Set<number>();
      v.paymentDateChanges.forEach((c, i) => {
        if (c.paymentNumber > n)
          issue(`paymentDateChanges.${i}.paymentNumber`, `The loan has only ${n} payments`);
        else if (seen.has(c.paymentNumber))
          issue(`paymentDateChanges.${i}.paymentNumber`, 'Each payment can be moved once');
        else actual[c.paymentNumber - 1] = c.date;
        seen.add(c.paymentNumber);
      });
      let previous = paymentsStart;
      actual.forEach((date, k) => {
        if (compareIso(date, previous) <= 0) {
          const i = v.paymentDateChanges.findIndex(
            (c) => c.paymentNumber === k + 1 || c.paymentNumber === k,
          );
          issue(
            i >= 0 ? `paymentDateChanges.${i}.date` : 'paymentDateChanges',
            `Payment ${k + 1} would be made before or on the same day as the payment before it`,
          );
        }
        previous = date;
      });
    }
  }
}

/** Input as a user or URL supplies it (defaults optional). */
export type LoanInputRaw = z.input<typeof loanInputSchema>;
/** Validated, normalized input the engine works from. */
export type LoanInput = z.output<typeof loanInputSchema>;

export interface FieldError {
  field: string;
  message: string;
}

export type ParseResult = { ok: true; input: LoanInput } | { ok: false; errors: FieldError[] };

export function parseLoanInput(raw: unknown): ParseResult {
  const parsed = loanInputSchema.safeParse(raw);
  if (parsed.success) return { ok: true, input: parsed.data };
  return {
    ok: false,
    errors: parsed.error.issues.map((i) => ({
      field: i.path.join('.') || 'input',
      message: i.message,
    })),
  };
}

/** Field builders shared by the Phase 4 analysis schemas. */
export { amount as amountField, percent as percentField, isoDate as isoDateField };

/** Turns a zod error into the field errors every engine entry point returns. */
export function zodErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((i) => ({ field: i.path.join('.') || 'input', message: i.message }));
}
