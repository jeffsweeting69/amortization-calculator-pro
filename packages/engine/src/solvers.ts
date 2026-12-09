import { z } from 'zod';
import { calculateLoan, type CalculationOutcome } from './calculate';
import { compareIso } from './dates';
import { CENT, d, Decimal, money, roundMoney, ZERO } from './money';
import type { LoanResult } from './types';
import {
  amountField,
  percentField,
  zodErrors,
  type FieldError,
  type LoanInputRaw,
} from './validation';

type Fail = { ok: false; errors: FieldError[] };

/**
 * Loan term from a payment: how many monthly payments a given payment takes to repay a loan.
 * Solves n from the annuity formula, then runs the engine with that term and the payment, so the
 * schedule (and its smaller final payment) is the engine's own.
 */
export function termForPayment(
  base: Omit<LoanInputRaw, 'termMonths' | 'paymentOverride'>,
  payment: string,
): { ok: true; months: number; result: LoanResult } | Fail {
  const p = d(payment.replace(/[,$\s]/g, '') || '0');
  if (!p.gt(0))
    return {
      ok: false,
      errors: [{ field: 'payment', message: 'Payment must be greater than zero' }],
    };
  const probe = calculateLoan({ ...base, termMonths: 12 });
  if (!probe.ok) return probe;
  if (probe.result.input.frequency !== 'monthly')
    return {
      ok: false,
      errors: [{ field: 'frequency', message: 'The term calculator uses monthly payments' }],
    };
  const balance = d(probe.result.summary.principalBorrowed).plus(probe.result.input.financedFees);
  const i = d(probe.result.input.annualRatePercent).div(1200);
  let n: number;
  if (i.isZero()) n = balance.div(p).ceil().toNumber();
  else {
    const interest = roundMoney(balance.times(i));
    if (p.lte(interest))
      return {
        ok: false,
        errors: [
          {
            field: 'payment',
            message: `Payment must be more than the first month's interest of ${money(interest)}, or the loan is never repaid`,
          },
        ],
      };
    // n = -ln(1 - iB/P) / ln(1 + i)
    n = d(1).minus(i.times(balance).div(p)).ln().neg().div(i.plus(1).ln()).ceil().toNumber();
  }
  if (n > 600)
    return {
      ok: false,
      errors: [
        { field: 'payment', message: 'At this payment the loan would take more than 50 years' },
      ],
    };
  // Rounding can leave the required payment a cent above P for this n; step up until it fits.
  for (let m = Math.max(1, n); m <= Math.min(600, n + 2); m++) {
    const r = calculateLoan({ ...base, termMonths: m, paymentOverride: money(p) });
    // The final payment may never be larger than the payment itself.
    if (r.ok && d(r.result.summary.finalPayment.payment).lte(p))
      return { ok: true, months: r.result.summary.numberOfPayments, result: r.result };
  }
  return {
    ok: false,
    errors: [{ field: 'payment', message: 'Could not find a term for this payment' }],
  };
}

/**
 * The smallest extra amount, added to every payment, that pays the loan off on or before a target
 * date. Searches whole cents with the engine itself, so the answer and its schedule always agree.
 */
export function extraForTargetDate(
  input: LoanInputRaw,
  targetDate: string,
):
  | { ok: true; extra: string; result: LoanResult; baseline: LoanResult; alreadyMet: boolean }
  | Fail {
  const base = calculateLoan(input);
  if (!base.ok) return base;
  const baseline = base.result;
  if (compareIso(targetDate, baseline.input.firstPaymentDate) < 0)
    return {
      ok: false,
      errors: [
        { field: 'targetDate', message: 'Target date must be on or after the first payment' },
      ],
    };
  if (compareIso(baseline.summary.payoffDate, targetDate) <= 0)
    return { ok: true, extra: '0.00', result: baseline, baseline, alreadyMet: true };
  const run = (extra: Decimal): CalculationOutcome =>
    calculateLoan({
      ...input,
      recurringExtras: [
        ...(input.recurringExtras ?? []),
        {
          amount: money(extra),
          frequency: 'per-payment',
          startDate: baseline.input.firstPaymentDate,
        },
      ],
    });
  const meets = (o: CalculationOutcome) =>
    o.ok && compareIso(o.result.summary.payoffDate, targetDate) <= 0;
  // Paying the whole balance with the first payment always meets any target on or after it.
  let lo = ZERO;
  let hi = d(baseline.summary.principalBorrowed).plus(baseline.input.financedFees);
  if (!meets(run(hi)))
    return {
      ok: false,
      errors: [{ field: 'targetDate', message: 'No extra payment can reach this date' }],
    };
  while (hi.minus(lo).gt(CENT)) {
    const mid = roundMoney(lo.plus(hi).div(2), 'down');
    if (meets(run(mid))) hi = mid;
    else lo = mid;
  }
  const final = run(hi);
  if (!final.ok) return final;
  return { ok: true, extra: money(hi), result: final.result, baseline, alreadyMet: false };
}

export const affordabilityInputSchema = z.object({
  /** Gross (before-tax) monthly income. */
  monthlyIncome: amountField('Monthly income').refine(
    (v) => d(v).gt(0),
    'Monthly income must be greater than zero',
  ),
  /** Other monthly debt payments: car, student loans, card minimums, child support. */
  monthlyDebts: amountField('Monthly debts').default('0'),
  downPayment: amountField('Down payment').default('0'),
  ratePercent: percentField('Interest rate'),
  termMonths: z.number().int().min(12).max(480),
  propertyTaxPercent: percentField('Property tax rate').default('0'),
  insuranceAnnual: amountField('Homeowners insurance').default('0'),
  hoaMonthly: amountField('HOA dues').default('0'),
  pmiPercent: percentField('PMI rate').default('0'),
  /** Housing costs as a share of income (front-end ratio). */
  frontRatioPercent: percentField('Housing ratio').default('28'),
  /** All debts including housing as a share of income (back-end ratio). */
  backRatioPercent: percentField('Total debt ratio').default('36'),
});

export type AffordabilityInputRaw = z.input<typeof affordabilityInputSchema>;

export interface Affordability {
  maxPrice: string;
  loanAmount: string;
  /** The monthly housing budget the ratios allow, and which ratio set it. */
  budget: string;
  limitedBy: 'housing ratio' | 'total debt ratio';
  principalAndInterest: string;
  propertyTax: string;
  insurance: string;
  pmi: string;
  hoa: string;
  totalHousing: string;
  housingRatioPercent: string;
  totalDebtRatioPercent: string;
  result: LoanResult | null;
  notes: string[];
}

/**
 * Highest home price whose full monthly housing cost fits within both debt-to-income ratios.
 * Housing cost is linear in the price, so it is solved directly, rounded down to $100, then checked
 * with the engine (and stepped down if rounding pushed it a cent over).
 */
export function affordability(
  raw: unknown,
  startDate: string,
  firstPaymentDate: string,
): { ok: true; affordability: Affordability } | Fail {
  const parsed = affordabilityInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) };
  const a = parsed.data;
  const income = d(a.monthlyIncome);
  const front = income.times(a.frontRatioPercent).div(100);
  const back = income.times(a.backRatioPercent).div(100).minus(a.monthlyDebts);
  const budget = Decimal.min(front, back);
  const limitedBy = front.lte(back) ? 'housing ratio' : 'total debt ratio';
  const fixed = d(a.insuranceAnnual).div(12).plus(a.hoaMonthly);
  const notes: string[] = [];
  if (budget.minus(fixed).lte(0))
    return {
      ok: false,
      errors: [
        {
          field: 'monthlyDebts',
          message:
            'Your debts and fixed housing costs already use the whole budget the ratios allow',
        },
      ],
    };

  const i = d(a.ratePercent).div(1200);
  const n = a.termMonths;
  const factor = i.isZero() ? d(1).div(n) : i.div(d(1).minus(i.plus(1).pow(-n)));
  const taxRate = d(a.propertyTaxPercent).div(1200);
  const pmiRate = d(a.pmiPercent).div(1200);
  const down = d(a.downPayment);
  // cost(p) = (p - down)(factor + pmi) + p*tax + fixed, PMI only when (p - down)/p > 80%.
  const solve = (withPmi: boolean) => {
    const f = factor.plus(withPmi ? pmiRate : 0);
    return budget.minus(fixed).plus(down.times(f)).div(f.plus(taxRate));
  };
  const ltv = (p: Decimal) => (p.gt(0) ? p.minus(down).div(p) : ZERO);
  let price: Decimal;
  if (pmiRate.isZero()) price = solve(false);
  else {
    // Three cases: a price above 80% LTV with PMI, one at or below 80% without it, or exactly
    // 80% LTV when PMI makes anything above it unaffordable. Take the highest that is consistent.
    const options: Decimal[] = [];
    const withPmi = solve(true);
    if (ltv(withPmi).gt(0.8)) options.push(withPmi);
    const without = solve(false);
    if (ltv(without).lte(0.8)) options.push(without);
    const at80 = down.div(0.2);
    if (at80.minus(down).times(factor).plus(at80.times(taxRate)).plus(fixed).lte(budget))
      options.push(at80);
    price = options.length ? Decimal.max(...options) : ZERO;
  }
  price = price.div(100).floor().times(100);

  const breakdown = (p: Decimal) => {
    const loan = Decimal.max(p.minus(down), ZERO);
    const pmiOn = pmiRate.gt(0) && p.gt(0) && loan.div(p).gt(0.8);
    const r = loan.gt(0)
      ? calculateLoan({
          loanType: 'mortgage',
          loanAmount: money(p),
          downPayment: money(down),
          annualRatePercent: a.ratePercent,
          termMonths: n,
          startDate,
          firstPaymentDate,
        })
      : null;
    const pi = r?.ok ? d(r.result.summary.regularPayment) : ZERO;
    const tax = roundMoney(p.times(taxRate));
    const ins = roundMoney(d(a.insuranceAnnual).div(12));
    const pmi = pmiOn ? roundMoney(loan.times(pmiRate)) : ZERO;
    const total = pi.plus(tax).plus(ins).plus(pmi).plus(a.hoaMonthly);
    return { loan, pi, tax, ins, pmi, total, result: r?.ok ? r.result : null };
  };
  let b = breakdown(price);
  while (b.total.gt(budget) && price.gt(0)) {
    price = price.minus(100);
    b = breakdown(price);
  }
  if (price.lte(down))
    notes.push('At these numbers the down payment covers the whole price you can afford.');
  notes.push(
    'Lenders set their own limits; these ratios (28% and 36% by default) are common guidelines, not an approval.',
  );
  return {
    ok: true,
    affordability: {
      maxPrice: money(price),
      loanAmount: money(b.loan),
      budget: money(budget),
      limitedBy,
      principalAndInterest: money(b.pi),
      propertyTax: money(b.tax),
      insurance: money(b.ins),
      pmi: money(b.pmi),
      hoa: money(d(a.hoaMonthly)),
      totalHousing: money(b.total),
      housingRatioPercent: b.total.div(income).times(100).toFixed(1),
      totalDebtRatioPercent: b.total.plus(a.monthlyDebts).div(income).times(100).toFixed(1),
      result: b.result,
      notes,
    },
  };
}
