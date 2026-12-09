import { z } from 'zod';
import { d, money, roundMoney, ZERO, type Decimal } from './money';
import type { LoanResult } from './types';
import { amountField, percentField, zodErrors, type FieldError } from './validation';

export const housingInputSchema = z.object({
  /** Home value used for property tax (when given as a percent) and for PMI loan-to-value. */
  homeValue: amountField('Home price').refine(
    (v) => d(v).gt(0),
    'Home price must be greater than zero',
  ),
  propertyTaxKind: z.enum(['percent', 'amount']).default('percent'),
  /** Annual property tax: percent of the home value, or dollars a year. */
  propertyTax: amountField('Property tax').default('0'),
  /** Homeowners insurance, dollars a year. */
  insuranceAnnual: amountField('Homeowners insurance').default('0'),
  /** Private mortgage insurance, annual percent of the original loan amount. Charged only above 80% LTV. */
  pmiPercent: percentField('PMI rate')
    .refine((v) => d(v).lte(5), 'PMI rate cannot exceed 5%')
    .default('0'),
  hoaMonthly: amountField('HOA dues').default('0'),
  otherMonthly: amountField('Other monthly costs').default('0'),
});

export type HousingInputRaw = z.input<typeof housingInputSchema>;
export type HousingInput = z.output<typeof housingInputSchema>;

export interface HousingMonth {
  principalAndInterest: string;
  propertyTax: string;
  insurance: string;
  pmi: string;
  hoa: string;
  other: string;
  /** Taxes, insurance and PMI: what a lender usually collects into escrow. */
  escrow: string;
  total: string;
}

export interface HousingAnalysis {
  /** The first month's costs. */
  firstMonth: HousingMonth;
  /** The same month after PMI ends (equal to firstMonth when there is no PMI). */
  afterPmi: HousingMonth;
  loanToValuePercent: string;
  pmi: {
    applies: boolean;
    monthly: string;
    /** Payment after which the borrower can ask to cancel: the balance reaches 80% of the original value. */
    requestAfterPayment: number | null;
    requestDate: string | null;
    /**
     * Automatic termination (Homeowners Protection Act): the scheduled balance on the original
     * amortization schedule reaches 78% of the original value, or the loan's midpoint.
     */
    automaticAfterPayment: number | null;
    automaticDate: string | null;
    payments: number;
    total: string;
  };
  totals: {
    propertyTax: string;
    insurance: string;
    hoa: string;
    other: string;
    pmi: string;
    /** Principal, interest and fees on the loan plus every housing cost over the loan. */
    housingCost: string;
  };
  notes: string[];
}

export type HousingOutcome =
  { ok: true; analysis: HousingAnalysis } | { ok: false; errors: FieldError[] };

const m12 = (annual: Decimal) => roundMoney(annual.div(12));

/**
 * Monthly housing cost for a monthly mortgage: principal and interest from the engine, plus property
 * tax, insurance, PMI, HOA and other costs, kept separate. `original` is the loan as written (no
 * extra payments); PMI's automatic end date follows it, while the request date follows `result`.
 */
export function analyzeHousing(
  raw: unknown,
  result: LoanResult,
  original: LoanResult = result,
): HousingOutcome {
  const parsed = housingInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) };
  const h = parsed.data;
  if (result.input.frequency !== 'monthly')
    return {
      ok: false,
      errors: [{ field: 'frequency', message: 'Housing costs need monthly payments' }],
    };

  const value = d(h.homeValue);
  const loan = d(original.summary.principalBorrowed).plus(original.input.financedFees);
  const ltv = loan.div(value).times(100);
  const tax = m12(
    h.propertyTaxKind === 'percent' ? value.times(h.propertyTax).div(100) : d(h.propertyTax),
  );
  const insurance = m12(d(h.insuranceAnnual));
  const hoa = d(h.hoaMonthly);
  const other = d(h.otherMonthly);
  const pmiApplies = d(h.pmiPercent).gt(0) && ltv.gt(80);
  const pmiMonthly = pmiApplies ? m12(loan.times(h.pmiPercent).div(100)) : ZERO;

  const scheduled = (r: LoanResult) => r.schedule.filter((x) => x.paymentNumber !== null);
  const firstAtOrBelow = (r: LoanResult, pct: number) =>
    scheduled(r).find((x) => d(x.endingBalance).lte(value.times(pct).div(100))) ?? null;
  const request = pmiApplies ? firstAtOrBelow(result, 80) : null;
  const automaticRow = pmiApplies ? firstAtOrBelow(original, 78) : null;
  const midpoint = Math.ceil(original.summary.numberOfPayments / 2);
  const autoNumber = pmiApplies
    ? Math.min(automaticRow?.paymentNumber ?? Infinity, midpoint)
    : null;
  const autoRow =
    autoNumber === null
      ? null
      : (scheduled(original).find((x) => x.paymentNumber === autoNumber) ?? null);
  // PMI is charged with every payment until it ends after the automatic-termination payment
  // (or the loan ends sooner with extra payments). Asking at 80% is optional, so totals assume automatic.
  const pmiPayments = pmiApplies ? Math.min(autoNumber!, result.summary.numberOfPayments) : 0;

  const month = (pmi: Decimal): HousingMonth => {
    const pi = d(
      result.summary.paymentChanges.length > 1
        ? result.summary.initialPayment
        : result.summary.regularPayment,
    );
    return {
      principalAndInterest: money(pi),
      propertyTax: money(tax),
      insurance: money(insurance),
      pmi: money(pmi),
      hoa: money(hoa),
      other: money(other),
      escrow: money(tax.plus(insurance).plus(pmi)),
      total: money(pi.plus(tax).plus(insurance).plus(pmi).plus(hoa).plus(other)),
    };
  };

  const n = result.summary.numberOfPayments;
  const totalPmi = pmiMonthly.times(pmiPayments);
  const totals = {
    propertyTax: money(tax.times(n)),
    insurance: money(insurance.times(n)),
    hoa: money(hoa.times(n)),
    other: money(other.times(n)),
    pmi: money(totalPmi),
    housingCost: money(
      d(result.summary.totalLoanCost)
        .plus(tax.plus(insurance).plus(hoa).plus(other).times(n))
        .plus(totalPmi),
    ),
  };
  const notes = [
    "Taxes, insurance and dues are held level at today's amounts; in practice they usually rise.",
  ];
  if (pmiApplies)
    notes.push(
      "PMI ends automatically when the balance is scheduled to reach 78% of the original value, or at the loan's midpoint. You can usually ask to cancel at 80% if your payments are current.",
    );
  if (d(h.pmiPercent).gt(0) && !pmiApplies)
    notes.push('No PMI: the loan is 80% of the home value or less.');

  return {
    ok: true,
    analysis: {
      firstMonth: month(pmiMonthly),
      afterPmi: month(ZERO),
      loanToValuePercent: ltv.toFixed(2),
      pmi: {
        applies: pmiApplies,
        monthly: money(pmiMonthly),
        requestAfterPayment: request?.paymentNumber ?? null,
        requestDate: request?.date ?? null,
        automaticAfterPayment: autoNumber,
        automaticDate: autoRow?.date ?? null,
        payments: pmiPayments,
        total: money(totalPmi),
      },
      totals,
      notes,
    },
  };
}
