import { describe, expect, it } from 'vitest';
import {
  balanceAfterPayment,
  calculateLoan,
  compareResults,
  d,
  expandExtras,
  parseLoanInput,
} from '../src';

const base = {
  loanAmount: '200000',
  annualRatePercent: '6',
  termMonths: 360,
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
};

function calc(raw: Record<string, unknown>) {
  const r = calculateLoan(raw);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  expect(r.result.valid, JSON.stringify(r.result.invariants.filter((c) => !c.passed))).toBe(true);
  return r.result;
}

describe('extra payment comparison', () => {
  const withExtra = calc({
    ...base,
    recurringExtras: [{ amount: '100', startDate: '2026-02-01' }],
  });
  const c = withExtra.extraPaymentComparison!;

  it('reports original and new payoff, interest, payments and cost', () => {
    expect(c.originalPayoffDate).toBe('2056-01-01');
    expect(c.newPayoffDate).toBe('2050-08-01');
    expect(c.originalNumberOfPayments).toBe(360);
    expect(c.newNumberOfPayments).toBe(295);
    expect(c.paymentsEliminated).toBe(65);
    expect(c.timeSaved).toEqual({ months: 65, days: 0 });
    expect(d(c.interestSaved).eq(d(c.originalTotalInterest).minus(c.newTotalInterest))).toBe(true);
    expect(d(c.interestSaved).gt(40000)).toBe(true);
    expect(d(c.costSaved).eq(c.interestSaved)).toBe(true);
    expect(c.totalExtraPayments).toBe(withExtra.summary.totalExtraPayments);
  });

  it('keeps the regular payment and the contract APR', () => {
    const plain = calc(base);
    expect(withExtra.summary.regularPayment).toBe(plain.summary.regularPayment);
    expect(withExtra.summary.aprPercent).toBe(plain.summary.aprPercent);
  });

  it('highlights extra principal in the additional column', () => {
    const row = withExtra.schedule[0]!;
    expect(row.additionalPayment).toBe('100.00');
    expect(row.totalPayment).toBe('1299.10');
    expect(row.principal).toBe('299.10');
  });

  it('never changes the original input', () => {
    const raw = Object.freeze({
      ...base,
      oneTimeExtras: Object.freeze([Object.freeze({ date: '2027-01-01', amount: '5000' })]),
    });
    const before = JSON.stringify(raw);
    calc(raw as unknown as Record<string, unknown>);
    expect(JSON.stringify(raw)).toBe(before);
  });

  it('compares any two results, such as monthly versus accelerated biweekly', () => {
    const monthly = calc(base);
    const biweekly = calc({
      ...base,
      frequency: 'biweekly',
      paymentOverride: '599.55',
      firstPaymentDate: '2026-01-15',
    });
    const cmp = compareResults(monthly, biweekly);
    expect(d(cmp.interestSaved).gt(0)).toBe(true);
    expect(cmp.timeSaved.months).toBeGreaterThan(50);
  });
});

describe('application rules', () => {
  const lump = { oneTimeExtras: [{ date: '2026-03-01', amount: '10000' }] };
  it('applies with the payment due that day, or holds it to the next one', () => {
    const withPayment = calc({ ...base, ...lump });
    const held = calc({ ...base, ...lump, extraApplication: 'held-until-next' });
    expect(withPayment.schedule[1]!.additionalPayment).toBe('10000.00');
    expect(held.schedule[1]!.additionalPayment).toBe('0.00');
    expect(held.schedule[2]!.additionalPayment).toBe('10000.00');
    expect(d(withPayment.summary.totalInterest).lt(held.summary.totalInterest)).toBe(true);
  });

  it('applies on its own date as a separate row', () => {
    const r = calc({
      ...base,
      extraApplication: 'principal-on-date',
      oneTimeExtras: [{ date: '2026-02-15', amount: '10000' }],
    });
    const row = r.schedule[1]!;
    expect(row.kind).toBe('extra');
    expect(row.paymentNumber).toBeNull();
    expect(row.date).toBe('2026-02-15');
    expect(row.interest).toBe('0.00');
    expect(row.principal).toBe('10000.00');
    expect(r.summary.numberOfPayments).toBe(
      r.schedule.filter((x) => x.kind === 'scheduled').length,
    );
  });

  it('caps extra principal at the balance', () => {
    const r = calc({
      ...base,
      loanAmount: '10000',
      termMonths: 36,
      oneTimeExtras: [{ date: '2026-03-01', amount: '999999' }],
    });
    const last = r.schedule.at(-1)!;
    expect(last.endingBalance).toBe('0.00');
    expect(d(last.additionalPayment).lte(last.beginningBalance)).toBe(true);
    expect(r.schedule).toHaveLength(2);
  });
});

describe('recurring extras', () => {
  const input = (patch: Record<string, unknown>) => {
    const p = parseLoanInput({ ...base, ...patch });
    if (!p.ok) throw new Error(JSON.stringify(p.errors));
    return p.input;
  };
  const due = ['2026-02-01', '2027-02-01', '2028-02-01'];

  it('rises by a fixed amount each year', () => {
    const x = expandExtras(
      input({
        recurringExtras: [
          {
            amount: '50',
            frequency: 'annual',
            startDate: '2026-02-01',
            increaseKind: 'amount',
            increaseValue: '25',
          },
        ],
      }),
      due,
      '2028-02-01',
    );
    expect(x.map((e) => e.amount.toFixed(2))).toEqual(['50.00', '75.00', '100.00']);
  });

  it('rises by a percentage each year', () => {
    const x = expandExtras(
      input({
        recurringExtras: [
          {
            amount: '100',
            frequency: 'annual',
            startDate: '2026-02-01',
            increaseKind: 'percent',
            increaseValue: '10',
          },
        ],
      }),
      due,
      '2028-02-01',
    );
    expect(x.map((e) => e.amount.toFixed(2))).toEqual(['100.00', '110.00', '121.00']);
  });

  it('stops at the end date', () => {
    const x = expandExtras(
      input({
        recurringExtras: [
          { amount: '10', frequency: 'monthly', startDate: '2026-01-15', endDate: '2026-04-14' },
        ],
      }),
      due,
      '2028-02-01',
    );
    expect(x.map((e) => e.date)).toEqual(['2026-01-15', '2026-02-15', '2026-03-15']);
  });
});

describe('payment override', () => {
  it('rejects a payment below the required amount', () => {
    const r = calculateLoan({ ...base, paymentOverride: '1000' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]!.field).toBe('paymentOverride');
  });

  it('pays the loan off early with a larger payment', () => {
    const r = calc({ ...base, paymentOverride: '1500' });
    expect(r.summary.regularPayment).toBe('1500.00');
    expect(r.summary.requiredPayment).toBe('1199.10');
    expect(r.summary.numberOfPayments).toBeLessThan(360);
    expect(r.extraPaymentComparison?.paymentsEliminated).toBeGreaterThan(0);
  });
});

describe('balance lookups with extra rows', () => {
  it('finds the balance after a scheduled payment number', () => {
    const r = calc({
      ...base,
      extraApplication: 'principal-on-date',
      oneTimeExtras: [{ date: '2026-02-15', amount: '10000' }],
    });
    expect(balanceAfterPayment(r, 2)).toBe(
      r.schedule.find((x) => x.paymentNumber === 2)!.endingBalance,
    );
  });
});
