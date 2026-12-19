import { describe, expect, it } from 'vitest';
import {
  analyzeRefinance,
  calculateLoan,
  computeApr,
  d,
  paymentDates,
  unitTime,
  type Frequency,
} from '../src';

/**
 * Regulation Z, Appendix J, paragraph (c)(1) examples (i) to (v): single advance,
 * regular payments, with and without odd first periods. Dates and expected APRs are
 * taken from the regulation's published examples.
 */
const EXAMPLES: {
  name: string;
  af: number;
  pmt: number;
  n: number;
  freq: Frequency;
  advance: string;
  first: string;
  t: number;
  f: number;
  apr: string;
}[] = [
  {
    name: '(i) monthly, regular first period',
    af: 5000,
    pmt: 230,
    n: 24,
    freq: 'monthly',
    advance: '1978-01-10',
    first: '1978-02-10',
    t: 1,
    f: 0,
    apr: '9.69',
  },
  {
    name: '(ii) monthly, long first period',
    af: 6000,
    pmt: 200,
    n: 36,
    freq: 'monthly',
    advance: '1978-02-10',
    first: '1978-04-01',
    t: 1,
    f: 19 / 30,
    apr: '11.82',
  },
  {
    name: '(iii) semimonthly, short first period',
    af: 5000,
    pmt: 219.17,
    n: 24,
    freq: 'semimonthly',
    advance: '1978-02-23',
    first: '1978-03-01',
    t: 0,
    f: 6 / 15,
    apr: '10.34',
  },
  {
    name: '(iv) quarterly, long first period',
    af: 10000,
    pmt: 385,
    n: 40,
    freq: 'quarterly',
    advance: '1978-05-23',
    first: '1978-10-01',
    t: 1,
    f: 39 / 90,
    apr: '8.97',
  },
  {
    name: '(v) weekly, long first period',
    af: 500,
    pmt: 17.6,
    n: 30,
    freq: 'weekly',
    advance: '1978-03-20',
    first: '1978-04-21',
    t: 4,
    f: 4 / 7,
    apr: '14.96',
  },
];

describe('Regulation Z Appendix J examples', () => {
  for (const ex of EXAMPLES) {
    it(ex.name, () => {
      // Time from the advance to the first payment is t whole unit-periods plus fraction f.
      const time = unitTime(ex.advance, ex.first, ex.freq);
      expect(time.t).toBe(ex.t);
      expect(time.f).toBeCloseTo(ex.f, 12);
      const dates = paymentDates(ex.first, ex.n, ex.freq);
      const apr = computeApr({
        amountFinanced: ex.af,
        advanceDate: ex.advance,
        frequency: ex.freq,
        payments: dates.map((date) => ({ date, amount: ex.pmt })),
      });
      expect(apr?.toFixed(2)).toBe(ex.apr);
    });
  }
});

describe('APR from the loan calculator', () => {
  it('equals the note rate when there are no fees and periods are regular', () => {
    const r = calculateLoan({
      loanAmount: '200000',
      annualRatePercent: '6',
      termMonths: 360,
      startDate: '2026-01-01',
      firstPaymentDate: '2026-02-01',
    });
    expect(r.ok && Number(r.result.summary.aprPercent)).toBeCloseTo(6, 2);
  });

  it('rises above the note rate when fees are paid at closing', () => {
    const r = calculateLoan({
      loanAmount: '200000',
      annualRatePercent: '6',
      termMonths: 360,
      originationFees: '4000',
      startDate: '2026-01-01',
      firstPaymentDate: '2026-02-01',
    });
    if (!r.ok) throw new Error('invalid');
    // Amount financed 196,000 repaid by 360 payments of 1,199.10: APR about 6.19%.
    expect(r.result.summary.amountFinanced).toBe('196000.00');
    expect(Number(r.result.summary.aprPercent)).toBeGreaterThan(6.17);
    expect(Number(r.result.summary.aprPercent)).toBeLessThan(6.21);
  });

  it('equals the note rate on every frequency when the first period is a regular one', () => {
    const firsts: Record<Frequency, string> = {
      weekly: '2026-01-08',
      biweekly: '2026-01-15',
      semimonthly: '2026-01-16',
      monthly: '2026-02-01',
      quarterly: '2026-04-01',
      semiannual: '2026-07-01',
      annual: '2027-01-01',
    };
    for (const [frequency, firstPaymentDate] of Object.entries(firsts)) {
      const r = calculateLoan({
        loanAmount: '300000',
        annualRatePercent: '6',
        termMonths: 360,
        frequency,
        startDate: '2026-01-01',
        firstPaymentDate,
      });
      if (!r.ok) throw new Error(frequency);
      expect(r.result.summary.aprPercent, frequency).toBe('6.000');
      expect(r.result.summary.prepaidInterest, frequency).toBe('0.00');
    }
  });

  it('counts interest for odd days before the first period as a prepaid finance charge', () => {
    const r = calculateLoan({
      loanAmount: '300000',
      annualRatePercent: '6',
      termMonths: 360,
      startDate: '2026-01-15',
      firstPaymentDate: '2026-03-01',
    });
    if (!r.ok) throw new Error('invalid');
    const s = r.result.summary;
    // 17 days (Jan 15 to Feb 1) at 6% over 365 days on 300,000.
    expect(s.prepaidInterest).toBe('838.36');
    expect(s.amountFinanced).toBe('299161.64');
    // Total of payments = amount financed + finance charge (Regulation Z).
    expect(d(s.amountFinanced).plus(s.financeCharge).eq(s.totalPayments)).toBe(true);
    // Without the prepaid interest the long first period pulled the APR down to 5.974%.
    expect(s.aprPercent).toBe('6.000');
    expect(r.result.methodology.assumptions.some((a) => a.includes('838.36'))).toBe(true);
  });

  it('is zero for an interest-free loan without fees', () => {
    const r = calculateLoan({
      loanAmount: '12000',
      annualRatePercent: '0',
      termMonths: 48,
      startDate: '2026-01-10',
      firstPaymentDate: '2026-02-10',
    });
    expect(r.ok && r.result.summary.aprPercent).toBe('0.000');
  });

  it('warns when the quoted APR differs from the computed APR by more than 1/8 point', () => {
    const r = calculateLoan({
      loanAmount: '20000',
      annualRatePercent: '7',
      statedAprPercent: '8',
      termMonths: 60,
      startDate: '2026-01-01',
      firstPaymentDate: '2026-02-01',
    });
    expect(r.ok && r.result.methodology.warnings.some((w) => w.includes('APR you entered'))).toBe(
      true,
    );
  });
});

describe('third-party closing costs', () => {
  const base = {
    loanAmount: '200000',
    annualRatePercent: '6',
    termMonths: 360,
    startDate: '2026-01-01',
    firstPaymentDate: '2026-02-01',
  };

  it('count in the total cost but not in the APR or finance charge', () => {
    const plain = calculateLoan(base);
    const r = calculateLoan({ ...base, closingCosts: '3500' });
    if (!plain.ok || !r.ok) throw new Error('invalid');
    expect(r.result.summary.aprPercent).toBe('6.000');
    expect(r.result.summary.financeCharge).toBe(plain.result.summary.financeCharge);
    expect(r.result.summary.amountFinanced).toBe('200000.00');
    expect(
      d(r.result.summary.totalLoanCost).minus(plain.result.summary.totalLoanCost).toFixed(2),
    ).toBe('3500.00');
  });

  it('stay out of the refinance APR, paid in cash or financed', () => {
    for (const financeCosts of [false, true]) {
      const a = analyzeRefinance({
        current: { balance: '250000', ratePercent: '7', remainingMonths: 300 },
        closingDate: '2026-01-01',
        newLoan: { ratePercent: '6', termMonths: 360, closingCosts: '4000', financeCosts },
      });
      if (!a.ok) throw new Error('invalid');
      const o = a.analysis.options[0]!;
      expect(o.result.summary.aprPercent, String(financeCosts)).toBe('6.000');
      expect(o.refinanceCosts).toBe('4000.00');
      expect(o.newLoanAmount).toBe(financeCosts ? '254000.00' : '250000.00');
    }
  });

  it('origination fees and points still raise the refinance APR', () => {
    const a = analyzeRefinance({
      current: { balance: '250000', ratePercent: '7', remainingMonths: 300 },
      closingDate: '2026-01-01',
      newLoan: {
        ratePercent: '6',
        termMonths: 360,
        closingCosts: '4000',
        originationFees: '1000',
        pointsPercent: '1',
      },
    });
    if (!a.ok) throw new Error('invalid');
    expect(Number(a.analysis.options[0]!.result.summary.aprPercent)).toBeGreaterThan(6.1);
  });
});
