import { z } from 'zod';
import { calculateLoan } from './calculate';
import { addMonths } from './dates';
import { d, money, roundMoney, ZERO, type Decimal } from './money';
import { breakEven, positions, savingsSeries } from './netPosition';
import type { LoanResult } from './types';
import { amountField, isoDateField, percentField, zodErrors, type FieldError } from './validation';

const months = (label: string, max = 600) =>
  z
    .number({ message: `${label} must be a whole number of months` })
    .int(`${label} must be a whole number of months`)
    .min(1, `${label} must be at least 1 month`)
    .max(max, `${label} cannot exceed ${max / 12} years`);

export const refinanceInputSchema = z.object({
  /** The existing loan, as it stands today. */
  current: z.object({
    balance: amountField('Current balance').refine(
      (v) => d(v).gt(0),
      'Current balance must be greater than zero',
    ),
    ratePercent: percentField('Current interest rate'),
    /** Principal and interest only. Optional: solved from balance, rate and remaining term when blank. */
    payment: amountField('Current payment').default('0'),
    remainingMonths: months('Remaining term'),
  }),
  /** Closing date of the new loan. The old loan's next payment is assumed one month later. */
  closingDate: isoDateField('Closing date'),
  newLoan: z.object({
    ratePercent: percentField('New interest rate'),
    termMonths: months('New loan term'),
    originationFees: amountField('Origination fees').default('0'),
    closingCosts: amountField('Closing costs').default('0'),
    /** Discount points, as percent of the new loan amount. */
    pointsPercent: percentField('Discount points')
      .refine((v) => d(v).lte(10), 'Discount points cannot exceed 10%')
      .default('0'),
    cashOut: amountField('Cash-out amount').default('0'),
    /** Other costs added to the loan, such as other debts paid off at closing. */
    otherFinanced: amountField('Other financed costs').default('0'),
    /** Add the fees, closing costs and points to the loan instead of paying them at closing. */
    financeCosts: z.boolean().default(false),
  }),
});

export type RefinanceInputRaw = z.input<typeof refinanceInputSchema>;
export type RefinanceInput = z.output<typeof refinanceInputSchema>;
export type NewLoanTerms = RefinanceInput['newLoan'];

export interface RefinanceOption {
  label: string;
  terms: NewLoanTerms;
  result: LoanResult;
  /** Amount borrowed on the new loan, including any financed costs. */
  newLoanAmount: string;
  /** Points in dollars. */
  points: string;
  /** Fees, closing costs and points together. */
  refinanceCosts: string;
  /** The part of the costs paid in cash at closing. */
  costsPaidAtClosing: string;
  payment: string;
  /** Current payment minus new payment (positive when the new payment is lower). */
  paymentDifference: string;
  totalInterest: string;
  payoffDate: string;
  /** Simple break-even: months for the lower payment to repay the costs; null if the payment is not lower. */
  paymentBreakEvenMonths: number | null;
  /**
   * Full break-even: the first month at which the new loan has cost less in total, counting
   * payments, costs, cash received and the balance still owed on each loan. Null if never.
   */
  breakEvenMonth: number | null;
  /** Lifetime savings against keeping the current loan (negative means refinancing costs more). */
  lifetimeSavings: string;
  /** Savings after each month, index 0 = at closing. */
  cumulativeSavings: string[];
}

export interface RefinanceAnalysis {
  input: RefinanceInput;
  current: {
    result: LoanResult;
    payment: string;
    /** Payment needed to repay the balance over the remaining term at the current rate. */
    requiredPayment: string;
    remainingInterest: string;
    payoffDate: string;
  };
  /** Your terms first, then the standard alternatives (shorter, longer, other rates). */
  options: RefinanceOption[];
  notes: string[];
  valid: boolean;
}

export type RefinanceOutcome =
  { ok: true; analysis: RefinanceAnalysis } | { ok: false; errors: FieldError[] };

function firstPayment(closing: string) {
  return addMonths(closing, 1);
}

function runCurrent(
  input: RefinanceInput,
): { ok: true; result: LoanResult; required: string } | { ok: false; errors: FieldError[] } {
  const c = input.current;
  const base = {
    loanType: 'fixed-installment',
    loanAmount: c.balance,
    annualRatePercent: c.ratePercent,
    termMonths: c.remainingMonths,
    startDate: input.closingDate,
    firstPaymentDate: firstPayment(input.closingDate),
  };
  const plain = calculateLoan(base);
  if (!plain.ok)
    return {
      ok: false,
      errors: plain.errors.map((e) => ({ ...e, field: `current.${mapCurrent(e.field)}` })),
    };
  const required = plain.result.summary.regularPayment;
  // A payment above the required one is kept: the extra goes to principal and the loan ends sooner.
  if (d(c.payment).gt(required)) {
    const over = calculateLoan({ ...base, paymentOverride: c.payment });
    if (over.ok) return { ok: true, result: over.result, required };
  }
  return { ok: true, result: plain.result, required };
}

function mapCurrent(field: string) {
  return field === 'loanAmount'
    ? 'balance'
    : field === 'annualRatePercent'
      ? 'ratePercent'
      : field === 'termMonths'
        ? 'remainingMonths'
        : field;
}

/**
 * Costs and the new loan amount. When costs are financed, points are charged on the larger amount.
 * Origination fees and points are finance charges; third-party closing costs are not, so they stay
 * out of the APR: paid in cash they are closing costs, financed they are part of the amount financed.
 */
function newAmounts(input: RefinanceInput, t: NewLoanTerms) {
  const base = d(input.current.balance).plus(t.cashOut).plus(t.otherFinanced);
  const fixed = d(t.originationFees).plus(t.closingCosts);
  const rate = d(t.pointsPercent).div(100);
  let points: Decimal;
  if (t.financeCosts) {
    // amount = base + fixed + points, points = rate * amount  =>  amount = (base + fixed) / (1 - rate)
    const amount = base.plus(fixed).div(d(1).minus(rate));
    points = roundMoney(amount.times(rate));
  } else {
    points = roundMoney(base.times(rate));
  }
  const costs = fixed.plus(points);
  const financeCharges = d(t.originationFees).plus(points);
  const closing = d(t.closingCosts);
  return {
    base,
    points,
    costs,
    financed: t.financeCosts ? costs : ZERO,
    cash: t.financeCosts ? ZERO : costs,
    engine: t.financeCosts
      ? {
          loanAmount: base.plus(closing),
          originationFees: ZERO,
          financedFees: financeCharges,
          closingCosts: ZERO,
        }
      : {
          loanAmount: base,
          originationFees: financeCharges,
          financedFees: ZERO,
          closingCosts: closing,
        },
  };
}

function runOption(
  input: RefinanceInput,
  label: string,
  t: NewLoanTerms,
  current: LoanResult,
): { ok: true; option: RefinanceOption } | { ok: false; errors: FieldError[] } {
  const a = newAmounts(input, t);
  const outcome = calculateLoan({
    loanType: 'fixed-installment',
    loanAmount: money(a.engine.loanAmount),
    annualRatePercent: t.ratePercent,
    termMonths: t.termMonths,
    startDate: input.closingDate,
    firstPaymentDate: firstPayment(input.closingDate),
    originationFees: money(a.engine.originationFees),
    financedFees: money(a.engine.financedFees),
    closingCosts: money(a.engine.closingCosts),
  });
  if (!outcome.ok)
    return {
      ok: false,
      errors: outcome.errors.map((e) => ({
        field:
          e.field === 'annualRatePercent'
            ? 'newLoan.ratePercent'
            : e.field === 'termMonths'
              ? 'newLoan.termMonths'
              : `newLoan.${e.field}`,
        message: e.message,
      })),
    };
  const result = outcome.result;
  const horizon = Math.max(current.summary.numberOfPayments, result.summary.numberOfPayments);
  const received = d(t.cashOut).plus(t.otherFinanced);
  const keep = positions(current, ZERO, ZERO, horizon);
  const refi = positions(result, a.cash, received, horizon);
  const pay = d(current.summary.regularPayment);
  const newPay = d(result.summary.regularPayment);
  const diff = pay.minus(newPay);
  return {
    ok: true,
    option: {
      label,
      terms: t,
      result,
      newLoanAmount: money(a.base.plus(a.financed)),
      points: money(a.points),
      refinanceCosts: money(a.costs),
      costsPaidAtClosing: money(a.cash),
      payment: money(newPay),
      paymentDifference: money(diff),
      totalInterest: result.summary.totalInterest,
      payoffDate: result.summary.payoffDate,
      paymentBreakEvenMonths: diff.gt(0)
        ? a.costs.isZero()
          ? 0
          : a.costs.div(diff).ceil().toNumber()
        : null,
      breakEvenMonth: breakEven(keep, refi),
      lifetimeSavings: money(keep.at(-1)!.minus(refi.at(-1)!)),
      cumulativeSavings: savingsSeries(keep, refi),
    },
  };
}

/** Standard alternatives to the terms the borrower entered, as the spec asks. */
function alternatives(t: NewLoanTerms): { label: string; terms: NewLoanTerms }[] {
  const out: { label: string; terms: NewLoanTerms }[] = [];
  const shorter =
    t.termMonths > 180 ? 180 : t.termMonths > 120 ? 120 : t.termMonths > 60 ? t.termMonths - 60 : 0;
  if (shorter > 0)
    out.push({
      label: `Shorter term: ${shorter / 12} years`,
      terms: { ...t, termMonths: shorter },
    });
  const longer = t.termMonths < 360 ? 360 : 0;
  if (longer)
    out.push({ label: `Longer term: ${longer / 12} years`, terms: { ...t, termMonths: longer } });
  const rate = d(t.ratePercent);
  for (const delta of ['-0.5', '0.5']) {
    const r = rate.plus(delta);
    if (r.gte(0))
      out.push({
        label: `Rate ${delta.startsWith('-') ? 'half a point lower' : 'half a point higher'}: ${r.toFixed(3)}%`,
        terms: { ...t, ratePercent: r.toString() },
      });
  }
  return out;
}

/**
 * Refinance analysis. The baseline is always the existing loan's remaining balance and remaining
 * term at its current rate; every option is a separate, checked engine run.
 */
export function analyzeRefinance(raw: unknown): RefinanceOutcome {
  const parsed = refinanceInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) };
  const input = parsed.data;
  const cur = runCurrent(input);
  if (!cur.ok) return cur;
  const current = cur.result;
  const notes: string[] = [];
  if (d(input.current.payment).gt(0)) {
    const entered = d(input.current.payment);
    if (entered.lt(cur.required))
      notes.push(
        `The payment you entered (${money(entered)}) is less than the ${cur.required} needed to repay ${money(d(input.current.balance))} over ${input.current.remainingMonths} months at ${input.current.ratePercent}%. If it includes nothing but principal and interest, check the balance, rate and remaining term. We used ${cur.required}.`,
      );
    else if (entered.gt(cur.required))
      notes.push(
        `Your payment is more than the required ${cur.required}; the extra goes to principal, so the current loan ends sooner.`,
      );
  }
  const mine = runOption(input, 'Your refinance', input.newLoan, current);
  if (!mine.ok) return mine;
  const options = [mine.option];
  for (const alt of alternatives(input.newLoan)) {
    const r = runOption(input, alt.label, alt.terms, current);
    if (r.ok) options.push(r.option);
  }
  if (d(input.newLoan.cashOut).gt(0))
    notes.push(
      'Cash out is treated as money you receive: it raises the new balance but is counted in your favor when comparing costs.',
    );
  notes.push(
    'Payments are principal and interest only. Taxes, insurance and mortgage insurance are not included.',
  );
  return {
    ok: true,
    analysis: {
      input,
      current: {
        result: current,
        payment: current.summary.regularPayment,
        requiredPayment: cur.required,
        remainingInterest: current.summary.totalInterest,
        payoffDate: current.summary.payoffDate,
      },
      options,
      notes,
      valid: current.valid && options.every((o) => o.result.valid),
    },
  };
}
