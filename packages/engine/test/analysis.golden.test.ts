import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  affordability,
  analyzeHousing,
  analyzeRefinance,
  calculateLoan,
  extraForTargetDate,
  planDebtPayoff,
  termForPayment,
  type LoanResult,
} from '../src';

/* eslint-disable @typescript-eslint/no-explicit-any -- golden cases are plain JSON */
const cases: { input: any; expected: any }[] = JSON.parse(
  readFileSync(new URL('../../../reference/analysis_golden.json', import.meta.url), 'utf8'),
);
const START = '2026-01-01';
const FIRST = '2026-02-01';

function loan(raw: Record<string, unknown>): LoanResult {
  const r = calculateLoan({ startDate: START, firstPaymentDate: FIRST, ...raw });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.result;
}

const run: Record<string, (c: any) => any> = {
  refinance(c) {
    const r = analyzeRefinance({
      current: {
        balance: c.balance,
        ratePercent: c.currentRate,
        remainingMonths: c.remainingMonths,
        payment: c.currentPayment ?? '0',
      },
      closingDate: c.closingDate,
      newLoan: {
        ratePercent: c.newRate,
        termMonths: c.newTermMonths,
        originationFees: c.originationFees ?? '0',
        closingCosts: c.closingCosts ?? '0',
        pointsPercent: c.pointsPercent ?? '0',
        cashOut: c.cashOut ?? '0',
        otherFinanced: c.otherFinanced ?? '0',
        financeCosts: c.financeCosts ?? false,
      },
    });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const a = r.analysis;
    const o = a.options[0]!;
    expect(a.valid).toBe(true);
    return {
      currentPayment: a.current.result.summary.regularPayment,
      currentInterest: a.current.remainingInterest,
      newPayment: o.payment,
      newInterest: o.totalInterest,
      points: o.points,
      refinanceCosts: o.refinanceCosts,
      paymentBreakEvenMonths: o.paymentBreakEvenMonths,
      breakEvenMonth: o.breakEvenMonth,
      lifetimeSavings: o.lifetimeSavings,
      newPayoffDate: o.payoffDate,
    };
  },
  housing(c) {
    const base = {
      loanType: 'mortgage',
      loanAmount: c.price,
      downPayment: c.down,
      annualRatePercent: c.rate,
      termMonths: c.termMonths,
    };
    const result = loan({ ...base, ...(c.extras ? { recurringExtras: c.extras } : {}) });
    const original = loan(base);
    const h = analyzeHousing(
      {
        homeValue: c.price,
        propertyTax: c.taxPercent,
        insuranceAnnual: c.insurance,
        pmiPercent: c.pmiPercent,
        hoaMonthly: c.hoa ?? '0',
      },
      result,
      original,
    );
    if (!h.ok) throw new Error(JSON.stringify(h.errors));
    const a = h.analysis;
    return {
      principalAndInterest: a.firstMonth.principalAndInterest,
      monthlyTotal: a.firstMonth.total,
      pmiMonthly: a.pmi.monthly,
      pmiRequestAfter: a.pmi.requestAfterPayment,
      pmiAutomaticAfter: a.pmi.automaticAfterPayment,
      pmiTotal: a.pmi.total,
      housingCost: a.totals.housingCost,
    };
  },
  term(c) {
    const r = termForPayment(
      {
        loanAmount: c.amount,
        annualRatePercent: c.rate,
        startDate: START,
        firstPaymentDate: FIRST,
      },
      c.payment,
    );
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    return { months: r.months, finalPayment: r.result.summary.finalPayment.payment };
  },
  target(c) {
    const r = extraForTargetDate(
      {
        loanAmount: c.amount,
        annualRatePercent: c.rate,
        termMonths: c.termMonths,
        startDate: START,
        firstPaymentDate: FIRST,
      },
      c.target,
    );
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    return r.alreadyMet
      ? { extra: r.extra }
      : { extra: r.extra, payoffDate: r.result.summary.payoffDate };
  },
  afford(c) {
    const r = affordability(
      {
        monthlyIncome: c.income,
        monthlyDebts: c.debts ?? '0',
        downPayment: c.down,
        ratePercent: c.rate,
        termMonths: c.termMonths,
        propertyTaxPercent: c.taxPercent,
        insuranceAnnual: c.insurance,
        pmiPercent: c.pmiPercent,
        hoaMonthly: c.hoa ?? '0',
      },
      START,
      FIRST,
    );
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    return { maxPrice: r.affordability.maxPrice, totalHousing: r.affordability.totalHousing };
  },
  debts(c) {
    const r = planDebtPayoff({
      debts: c.debts.map((x: any) => ({
        balance: x.balance,
        ratePercent: x.rate,
        minimumPayment: x.min,
      })),
      monthlyBudget: c.budget,
      firstPaymentDate: FIRST,
    });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const out: Record<string, unknown> = {};
    for (const [k, p] of Object.entries(r.comparison.plans))
      out[k] = {
        months: p!.months,
        totalInterest: p!.totalInterest,
        payoffMonths: p!.debts.map((x) => x.payoffMonth),
      };
    return out;
  },
};

describe('Phase 4 analyses match the independent Python reference', () => {
  it.each(cases.map((c) => [c.input.id, c] as const))('%s', (_id, c) => {
    const got = run[c.input.kind]!(c.input);
    // Python prints whole amounts without trailing zeros in a few places (e.g. "1500").
    const norm = (v: unknown): unknown =>
      typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)
        ? Number(v).toFixed(2)
        : v && typeof v === 'object'
          ? JSON.parse(JSON.stringify(v), (_k, x) =>
              typeof x === 'string' && /^-?\d+(\.\d+)?$/.test(x) ? Number(x).toFixed(2) : x,
            )
          : v;
    expect(norm(got)).toEqual(norm(c.expected));
  });
});
