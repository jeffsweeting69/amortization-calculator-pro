import { z } from 'zod';
import { addMonths, compareIso, isValidIso } from './dates';
import { FREQUENCIES, isMonthBased, paymentCount, type Frequency } from './frequency';
import { d } from './money';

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

export const ACCRUAL_METHODS = ['standard', 'monthly-30-360', 'actual-days'] as const;
export type AccrualMethod = (typeof ACCRUAL_METHODS)[number];

const frequencyKeys = Object.keys(FREQUENCIES) as [Frequency, ...Frequency[]];

/** How extra principal is applied (spec section 8). */
export const EXTRA_APPLICATIONS = ['with-scheduled-payment', 'principal-on-date', 'held-until-next'] as const;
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
    recurringExtras: z.array(recurringExtraSchema).max(10, 'Up to 10 recurring extra payments').default([]),
    oneTimeExtras: z.array(oneTimeExtraSchema).max(240, 'Up to 240 lump sums').default([]),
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
      if (x.endDate && isValidIso(x.endDate) && isValidIso(x.startDate) && compareIso(x.endDate, x.startDate) < 0) {
        issue(`recurringExtras.${i}.endDate`, 'End date must be on or after the start date');
      }
      if (x.increaseKind === 'percent' && DECIMAL.test(x.increaseValue) && d(x.increaseValue).gt(100)) {
        issue(`recurringExtras.${i}.increaseValue`, 'Yearly increase must be 100% or less');
      }
    });
    if (v.accrualMethod === 'monthly-30-360' && !isMonthBased(v.frequency)) {
      issue(
        'accrualMethod',
        'Monthly 30/360 accrual needs a monthly, quarterly, semiannual or annual schedule',
      );
    }
  });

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
