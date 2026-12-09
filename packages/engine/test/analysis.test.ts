import { describe, expect, it } from 'vitest';
import {
  analyzeRefinance,
  calculateLoan,
  compareLoans,
  d,
  planDebtPayoff,
  type LoanResult,
} from '../src';

const base = {
  loanAmount: '400000',
  downPayment: '40000',
  termMonths: 360,
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
};
function loan(extra: Record<string, unknown>): LoanResult {
  const r = calculateLoan({ ...base, ...extra });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.result;
}

describe('loan comparison', () => {
  const a = loan({ annualRatePercent: '6.5' });
  const b = loan({ annualRatePercent: '6.25', originationFees: '3600' });
  const c = loan({ annualRatePercent: '6', originationFees: '7200', termMonths: 180 });
  const m = compareLoans([a, b, c]);

  it('reconciles with each single-loan run', () => {
    [a, b, c].forEach((r, i) => {
      expect(m[i]!.totalInterest).toBe(r.summary.totalInterest);
      expect(m[i]!.totalLoanCost).toBe(r.summary.totalLoanCost);
      expect(m[i]!.payment).toBe(r.summary.regularPayment);
      const sixty = r.schedule.find((x) => x.paymentNumber === 60)!;
      expect(m[i]!.balanceAfterFiveYears).toBe(sixty.endingBalance);
    });
  });

  it('five-year cost is the fees plus the interest in the first 60 payments', () => {
    const interest = b.schedule
      .filter((x) => x.paymentNumber! <= 60)
      .reduce((s, x) => s.plus(x.interest), d(0));
    expect(m[1]!.fiveYearCost).toBe(interest.plus(3600).toFixed(2));
  });

  it('paying points breaks even after some years, and savings are against the most expensive', () => {
    expect(m[0]!.breakEvenVsFirst).toBeNull();
    expect(m[1]!.breakEvenVsFirst).toBeGreaterThan(12);
    expect(m[1]!.breakEvenVsFirst).toBeLessThan(120);
    const costs = m.map((x) => Number(x.totalLoanCost));
    const max = Math.max(...costs);
    m.forEach((x, i) => expect(Number(x.savingsVsHighest)).toBeCloseTo(max - costs[i]!, 2));
  });
});

describe('refinance', () => {
  const ok = (raw: unknown) => {
    const r = analyzeRefinance(raw);
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    return r.analysis;
  };
  const input = {
    current: { balance: '250000', ratePercent: '7', remainingMonths: 300 },
    closingDate: '2026-01-01',
    newLoan: { ratePercent: '6', termMonths: 300, closingCosts: '4000' },
  };

  it('same term at a lower rate saves money for life, with savings equal to the interest difference less costs', () => {
    const a = ok(input);
    const o = a.options[0]!;
    expect(Number(o.lifetimeSavings)).toBeCloseTo(
      Number(a.current.remainingInterest) - Number(o.totalInterest) - 4000,
      2,
    );
    expect(o.cumulativeSavings[0]).toBe('-4000.00');
    expect(o.breakEvenMonth).toBeGreaterThan(0);
  });

  it('offers shorter, longer and other-rate alternatives', () => {
    const labels = ok(input).options.map((o) => o.label);
    expect(labels[0]).toBe('Your refinance');
    expect(labels.some((l) => l.startsWith('Shorter term'))).toBe(true);
    expect(labels.some((l) => l.startsWith('Longer term'))).toBe(true);
    expect(labels.filter((l) => l.startsWith('Rate'))).toHaveLength(2);
  });

  it('refinancing into the same loan with no costs changes nothing', () => {
    const o = ok({ ...input, newLoan: { ratePercent: '7', termMonths: 300 } }).options[0]!;
    expect(o.lifetimeSavings).toBe('0.00');
    expect(o.breakEvenMonth).toBe(0);
  });

  it('reports field errors with paths', () => {
    const r = analyzeRefinance({ ...input, current: { ...input.current, balance: '0' } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]!.field).toBe('current.balance');
  });
});

describe('debt payoff', () => {
  it('rejects a budget below the minimums', () => {
    const r = planDebtPayoff({
      debts: [{ balance: '1000', ratePercent: '20', minimumPayment: '50' }],
      monthlyBudget: '40',
      firstPaymentDate: '2026-02-01',
    });
    expect(r.ok).toBe(false);
  });

  it('avalanche never pays more interest than snowball', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let x = seed;
      const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
      const debts = Array.from({ length: 2 + (seed % 4) }, () => {
        const balance = Math.round(500 + rnd() * 15000);
        return {
          balance: String(balance),
          ratePercent: (3 + rnd() * 25).toFixed(2),
          minimumPayment: String(Math.round(balance * 0.03 + 25)),
        };
      });
      const minSum = debts.reduce((s, q) => s + Number(q.minimumPayment), 0);
      const r = planDebtPayoff({
        debts,
        monthlyBudget: String(minSum + Math.round(rnd() * 800)),
        firstPaymentDate: '2026-02-01',
      });
      if (!r.ok) throw new Error(JSON.stringify(r.errors));
      const { avalanche, snowball } = r.comparison.plans;
      expect(Number(avalanche!.totalInterest)).toBeLessThanOrEqual(
        Number(snowball!.totalInterest) + 0.01,
      );
      // Every dollar paid is either principal or interest.
      const principal = debts.reduce((s, q) => s + Number(q.balance), 0);
      expect(Number(avalanche!.totalPaid)).toBeCloseTo(
        principal + Number(avalanche!.totalInterest),
        2,
      );
    }
  });
});
