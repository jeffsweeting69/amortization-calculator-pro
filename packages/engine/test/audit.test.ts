/**
 * Phase 6 accuracy audit: every case and invariant in spec section 21, mapped to evidence.
 * Golden cases come from independent Python models (reference/) and are checked row by row in
 * golden.test.ts and analysis.golden.test.ts; this file proves each spec category is covered and
 * adds the cross-cutting checks (determinism, immutability, invariants present everywhere).
 */
import { describe, expect, it } from 'vitest';
import analysisGolden from '../../../reference/analysis_golden.json';
import golden from '../../../reference/golden.json';
import { analyzeRefinance, calculateLoan, compareResults, withoutVoluntaryPayments } from '../src';

const ids = new Set((golden as { input: { id: string } }[]).map((c) => c.input.id));
const analysisIds = new Set(
  JSON.stringify(analysisGolden)
    .match(/"id":"[^"]+"/g)!
    .map((m) => m.slice(6, -1)),
);

/** Spec section 21 "Test:" list -> independent reference cases. */
export const SPEC_CASES: Record<string, string[]> = {
  'Zero-interest loans': [
    'zero-interest-12k-48m',
    'zero-interest-uneven-1000-7m',
    'p3-rate-to-zero',
  ],
  'High-interest loans': ['high-interest-29.99pct-36m'],
  'Short-term loans': ['short-term-6m', 'tiny-loan-1-payment'],
  'Long-term mortgages': ['mortgage-200k-6pct-30y', 'jumbo-40y'],
  'Irregular first payment periods': [
    'monthly-30-360-long-first-period',
    'actual-365-irregular-first',
    'actual-360-short-first',
  ],
  'Extra monthly payments': [
    'extra-100-monthly-with-payment',
    'extra-100-monthly-held',
    'increasing-by-amount',
  ],
  'One-time principal payments': ['lump-5000-month-24', 'on-date-standard', 'huge-extra-capped'],
  'Multiple lump-sum payments': ['multiple-lumps-and-annual', 'p3-two-recasts-extras'],
  'Biweekly payments': ['biweekly-300k-6.5pct-30y', 'accelerated-biweekly'],
  'Daily interest': [
    'p3-daily-simple-on-time',
    'p3-daily-simple-late-early',
    'p3-daily-simple-unpaid',
    'p3-daily-simple-extra-pays-unpaid',
    'actual-actual-leap-year',
  ],
  'Variable interest': [
    'p3-variable-recalc',
    'p3-variable-keep-payment-up',
    'p3-arm-5-1',
    'p3-arm-7-6-floor',
  ],
  'Balloon payments': [
    'balloon-commercial-500k-7pct-84m-bal-400k',
    'p3-balloon-30-due-7',
    'p3-balloon-io-commercial',
  ],
  'Interest-only periods': [
    'p3-interest-only-10y',
    'p3-interest-only-actual-days',
    'p3-io-arm-10-1',
  ],
  'Negative amortization': [
    'p3-negam-balance-cap',
    'p3-negam-recast-60',
    'p3-negam-with-rate-changes',
  ],
  'Final payment adjustments': [
    'zero-interest-uneven-1000-7m',
    'p3-steps-short-balloon',
    'payment-round-up',
  ],
  'Rounding edge cases': [
    'half-even-interest',
    'payment-round-up',
    'tiny-loan-1-payment',
    'end-of-month-schedule',
  ],
};
export const SPEC_ANALYSIS_CASES: Record<string, string[]> = {
  'Refinance comparisons': [
    'refi-rate-drop-cash-costs',
    'refi-financed-costs-15y',
    'refi-cash-out',
    'refi-overpaying-current',
  ],
};

/** Spec section 21 "Required financial invariants" -> invariant ids checked on every result. */
export const SPEC_INVARIANTS: Record<string, string[]> = {
  'Principal, interest and fees reconcile to the payment totals': ['payment-reconciles'],
  'Beginning and ending balances reconcile': ['balance-reconciles'],
  'Cumulative interest equals accumulated interest charges': ['cumulative-totals'],
  'Fully amortizing loans finish with a zero balance': ['ends-at-zero', 'principal-repaid'],
  'Additional principal never exceeds the outstanding amount': [
    'extra-within-balance',
    'no-overpayment',
  ],
  'Final payment adjustments are correct': ['final-payment', 'final-adjustment-bounded'],
};

const SAMPLE = {
  loanAmount: '300000',
  annualRatePercent: '6.5',
  termMonths: 360,
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
  recurringExtras: [{ amount: '150', frequency: 'per-payment', startDate: '2026-02-01' }],
  oneTimeExtras: [{ date: '2028-06-01', amount: '10000' }],
};

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    Object.values(o).forEach(deepFreeze);
    Object.freeze(o);
  }
  return o;
}

describe('accuracy audit (spec section 21)', () => {
  for (const [category, cases] of Object.entries(SPEC_CASES))
    it(`${category}: covered by independent reference cases`, () => {
      for (const id of cases) expect(ids.has(id), id).toBe(true);
    });
  for (const [category, cases] of Object.entries(SPEC_ANALYSIS_CASES))
    it(`${category}: covered by independent reference cases`, () => {
      for (const id of cases) expect(analysisIds.has(id), id).toBe(true);
    });

  it('every reference case passes every required invariant', () => {
    const required = Object.values(SPEC_INVARIANTS).flat();
    for (const c of golden as { input: { id: string } }[]) {
      const r = calculateLoan(c.input);
      if (!r.ok) throw new Error(c.input.id);
      for (const id of required) {
        const check = r.result.invariants.find((x) => x.id === id);
        expect(check?.passed, `${c.input.id}: ${id}`).toBe(true);
      }
    }
  });

  it('identical inputs and assumptions produce identical results', () => {
    const a = calculateLoan(SAMPLE);
    const b = calculateLoan(JSON.parse(JSON.stringify(SAMPLE)));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const r1 = analyzeRefinance({
      current: { balance: '280000', ratePercent: '7.25', remainingMonths: 324 },
      closingDate: '2026-12-09',
      newLoan: {
        ratePercent: '6.25',
        termMonths: 360,
        originationFees: '1500',
        closingCosts: '3500',
      },
    });
    const r2 = analyzeRefinance({
      current: { balance: '280000', ratePercent: '7.25', remainingMonths: 324 },
      closingDate: '2026-12-09',
      newLoan: {
        ratePercent: '6.25',
        termMonths: 360,
        originationFees: '1500',
        closingCosts: '3500',
      },
    });
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
  });

  it('scenario changes never modify the original data', () => {
    const input = deepFreeze(JSON.parse(JSON.stringify(SAMPLE)));
    const r = calculateLoan(input);
    if (!r.ok) throw new Error('invalid');
    const before = JSON.stringify(r.result);
    const original = calculateLoan(withoutVoluntaryPayments(r.result.input));
    if (!original.ok) throw new Error('invalid');
    compareResults(original.result, r.result);
    expect(JSON.stringify(r.result)).toBe(before);
    expect(input).toEqual(SAMPLE);
  });

  it('every regression found in earlier phases has a reference case', () => {
    // Phase 4 CI: daily simple interest with extras left unpaid interest at payoff.
    expect(ids.has('p3-daily-simple-extra-pays-unpaid')).toBe(true);
  });
});
