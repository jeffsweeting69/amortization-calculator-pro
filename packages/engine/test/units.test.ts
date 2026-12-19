import { describe, expect, it } from 'vitest';
import {
  addMonths,
  days30360,
  paymentCount,
  paymentDates,
  roundMoney,
  d,
  yearFraction,
  parseLoanInput,
  calculateLoan,
  balanceAfterPayment,
  balanceOnDate,
} from '../src';

describe('money', () => {
  it('avoids binary floating point error', () => {
    expect(d('0.1').plus('0.2').eq('0.3')).toBe(true);
  });
  it.each([
    ['2.345', 'half-up', '2.35'],
    ['2.345', 'half-even', '2.34'],
    ['2.355', 'half-even', '2.36'],
    ['2.341', 'up', '2.35'],
    ['2.349', 'down', '2.34'],
    ['-2.345', 'half-up', '-2.35'],
  ] as const)('rounds %s %s to %s', (v, mode, out) => {
    expect(roundMoney(d(v), mode).toFixed(2)).toBe(out);
  });
});

describe('dates', () => {
  it('keeps end-of-month anchors', () => {
    expect(addMonths('2026-01-31', 1, 31)).toBe('2026-02-28');
    expect(addMonths('2026-02-28', 1, 31)).toBe('2026-03-31');
    expect(addMonths('2028-01-31', 1, 31)).toBe('2028-02-29');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
  });
  it('generates schedules for each frequency', () => {
    expect(paymentDates('2026-01-31', 3, 'monthly')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
    ]);
    expect(paymentDates('2026-03-01', 4, 'semimonthly')).toEqual([
      '2026-03-01',
      '2026-03-16',
      '2026-04-01',
      '2026-04-16',
    ]);
    expect(paymentDates('2026-01-20', 3, 'semimonthly')).toEqual([
      '2026-01-20',
      '2026-02-05',
      '2026-02-20',
    ]);
    expect(paymentDates('2026-01-15', 2, 'semimonthly')).toEqual(['2026-01-15', '2026-01-30']);
    expect(paymentDates('2026-02-15', 2, 'semimonthly')).toEqual(['2026-02-15', '2026-02-28']);
    expect(paymentDates('2026-01-02', 3, 'biweekly')).toEqual([
      '2026-01-02',
      '2026-01-16',
      '2026-01-30',
    ]);
    expect(paymentDates('2026-11-30', 2, 'quarterly')).toEqual(['2026-11-30', '2027-02-28']);
  });
  it('counts payments from a term in months', () => {
    expect(paymentCount(360, 'monthly')).toBe(360);
    expect(paymentCount(360, 'biweekly')).toBe(780);
    expect(paymentCount(360, 'weekly')).toBe(1560);
    expect(paymentCount(12, 'annual')).toBe(1);
  });
});

describe('day counts', () => {
  it('30/360 US rules', () => {
    expect(days30360('2026-01-31', '2026-02-28')).toBe(30);
    expect(days30360('2026-01-29', '2026-02-28')).toBe(30);
    expect(days30360('2026-02-28', '2026-03-29')).toBe(30);
    expect(days30360('2026-01-31', '2026-02-27')).toBe(27);
    expect(days30360('2026-01-30', '2026-03-31')).toBe(60);
    expect(days30360('2026-02-28', '2026-03-31')).toBe(30);
    expect(days30360('2026-01-15', '2027-01-15')).toBe(360);
  });
  it('actual conventions', () => {
    expect(yearFraction('2026-01-01', '2027-01-01', 'actual/365').eq(1)).toBe(true);
    expect(yearFraction('2026-01-01', '2026-01-31', 'actual/360').eq(d(30).div(360))).toBe(true);
    expect(yearFraction('2028-01-01', '2029-01-01', 'actual/actual').eq(1)).toBe(true);
    // 2027-12-01 to 2028-02-01: 31 days of 2027 (/365) + 31 days of 2028 (/366)
    expect(
      yearFraction('2027-12-01', '2028-02-01', 'actual/actual').eq(
        d(31).div(365).plus(d(31).div(366)),
      ),
    ).toBe(true);
  });
});

const base = {
  loanAmount: '20000',
  annualRatePercent: '6',
  termMonths: 60,
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
};

describe('validation', () => {
  const errorsFor = (patch: Record<string, unknown>) => {
    const r = parseLoanInput({ ...base, ...patch });
    return r.ok ? [] : r.errors.map((e) => e.field);
  };
  it('accepts formatted numbers', () => {
    const r = parseLoanInput({ ...base, loanAmount: '$20,000.00' });
    expect(r.ok && r.input.loanAmount).toBe('20000.00');
  });
  it.each([
    [{ loanAmount: '0' }, 'loanAmount'],
    [{ loanAmount: 'abc' }, 'loanAmount'],
    [{ loanAmount: '-5' }, 'loanAmount'],
    [{ downPayment: '20000' }, 'downPayment'],
    [{ annualRatePercent: '101' }, 'annualRatePercent'],
    [{ termMonths: 0 }, 'termMonths'],
    [{ termMonths: 601 }, 'termMonths'],
    [{ firstPaymentDate: '2025-12-01' }, 'firstPaymentDate'],
    [{ firstPaymentDate: '2026-02-30' }, 'firstPaymentDate'],
    [{ firstPaymentDate: '2028-01-01' }, 'firstPaymentDate'],
    [{ balloonAmount: '20000' }, 'balloonAmount'],
    [{ originationFees: '25000' }, 'originationFees'],
    [{ gracePeriodMonths: 6 }, 'firstPaymentDate'],
    [{ accrualMethod: 'monthly-30-360', frequency: 'weekly' }, 'accrualMethod'],
  ])('rejects %o', (patch, field) => {
    expect(errorsFor(patch)).toContain(field);
  });
});

describe('calculator results', () => {
  it('splits the first payment into interest and principal', () => {
    const r = calculateLoan({
      loanAmount: '200000',
      annualRatePercent: '6',
      termMonths: 360,
      startDate: '2026-01-01',
      firstPaymentDate: '2026-02-01',
    });
    if (!r.ok) throw new Error('invalid');
    expect(r.result.summary.firstPayment).toMatchObject({
      payment: '1199.10',
      interest: '1000.00',
      principal: '199.10',
    });
    expect(r.result.summary.payoffDate).toBe('2056-01-01');
    expect(r.result.summary.numberOfPayments).toBe(360);
    expect(r.result.summary.totalLoanCost).toBe(r.result.summary.totalPayments);
  });

  it('separates down payment, fees and total cost', () => {
    const r = calculateLoan({
      ...base,
      loanAmount: '25000',
      downPayment: '5000',
      originationFees: '300',
      financedFees: '200',
    });
    if (!r.ok) throw new Error('invalid');
    const s = r.result.summary;
    expect(s.principalBorrowed).toBe('20000.00');
    expect(s.openingBalance).toBe('20200.00');
    expect(s.totalFees).toBe('500.00');
    expect(d(s.totalLoanCost).eq(d(s.totalPayments).plus(300))).toBe(true);
    expect(d(s.totalCostWithDownPayment).eq(d(s.totalLoanCost).plus(5000))).toBe(true);
    expect(d(s.totalInterest).eq(d(s.totalPayments).minus(20200))).toBe(true);
    expect(d(s.financeCharge).eq(d(s.totalInterest).plus(500))).toBe(true);
  });

  it('reports balances after a payment and on a date', () => {
    const r = calculateLoan(base);
    if (!r.ok) throw new Error('invalid');
    expect(balanceAfterPayment(r.result, 0)).toBe('20000.00');
    expect(balanceAfterPayment(r.result, 60)).toBe('0.00');
    expect(balanceOnDate(r.result, '2026-03-15')).toBe(r.result.schedule[1]!.endingBalance);
  });

  it('labels every result as a modeled estimate and names its method', () => {
    const r = calculateLoan({ ...base, accrualMethod: 'actual-days', dayCount: 'actual/360' });
    if (!r.ok) throw new Error('invalid');
    expect(r.result.dataKind).toBe('modeled-estimate');
    expect(r.result.methodology.label).toMatch(/Actual-days/);
    expect(r.result.methodology.dayCount).toBe('actual/360');
    expect(r.result.methodology.assumptions.join(' ')).toMatch(/not lender data/);
  });

  it('shows the balloon in the final payment', () => {
    const r = calculateLoan({ ...base, balloonAmount: '10000' });
    if (!r.ok) throw new Error('invalid');
    const last = r.result.schedule.at(-1)!;
    expect(last.includesBalloon).toBe(true);
    expect(Number(last.totalPayment)).toBeGreaterThan(10000);
    expect(last.endingBalance).toBe('0.00');
  });

  it('flags negative amortization when a long first period costs more than the payment', () => {
    const r = calculateLoan({
      loanAmount: '100000',
      annualRatePercent: '24',
      termMonths: 360,
      balloonAmount: '99000',
      accrualMethod: 'actual-days',
      startDate: '2026-01-01',
      firstPaymentDate: '2026-03-01',
    });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    expect(r.result.valid).toBe(true);
    expect(r.result.methodology.warnings.join(' ')).toMatch(/negative amortization/);
  });
});
