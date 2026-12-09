import { describe, expect, it } from 'vitest';
import { calculateLoan, trackPayments, type ActualPaymentRaw } from '../src';

const LOAN = {
  loanAmount: '300000',
  annualRatePercent: '6.5',
  termMonths: 360,
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
};

function projected(loan: object) {
  const r = calculateLoan(loan);
  if (!r.ok) throw new Error('invalid loan');
  return r.result;
}

function track(payments: ActualPaymentRaw[], loan: object = LOAN, asOf = '2028-01-15') {
  const r = trackPayments({ loan, payments, asOf });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.analysis;
}

describe('payment tracker', () => {
  it('paying exactly as scheduled reproduces the projected schedule', () => {
    for (const loan of [
      LOAN,
      { ...LOAN, accrualMethod: 'daily-simple', dayCount: 'actual/365' },
      { ...LOAN, accrualMethod: 'monthly-30-360' },
    ]) {
      const p = projected(loan);
      const paid = p.schedule.slice(0, 24).map((r) => ({ date: r.date, amount: r.totalPayment }));
      const a = track(paid, loan);
      a.rows.forEach((row, i) => {
        expect(row.interest).toBe(p.schedule[i]!.interest);
        expect(row.estimatedBalance).toBe(p.schedule[i]!.endingBalance);
        expect(row.differenceFromProjected).toBe('0.00');
      });
      expect(a.summary.paymentsCompleted).toBe(24);
      expect(a.summary.paymentsDueByAsOf).toBe(24);
      expect(a.summary.paymentsRemaining).toBe(336);
      expect(a.summary.estimatedPayoffDate).toBe(p.summary.payoffDate);
      expect(a.summary.actualInterestPaid).toBe(a.summary.projectedInterestToDate);
    }
  });

  it('an entered split is used as given and flagged as entered', () => {
    const p = projected(LOAN);
    const paid = p.schedule.slice(0, 3).map((r) => ({
      date: r.date,
      amount: r.totalPayment,
      principal: r.principal,
      interest: r.interest,
    }));
    const a = track(paid);
    expect(a.rows.every((r) => r.split === 'entered' && r.warnings.length === 0)).toBe(true);
    expect(a.summary.estimatedInterestPortion).toBe('0.00');
    expect(a.rows[2]!.estimatedBalance).toBe(p.schedule[2]!.endingBalance);
  });

  it('extra principal puts the loan ahead of schedule and shortens it', () => {
    const p = projected(LOAN);
    const paid = p.schedule.slice(0, 12).map((r) => ({
      date: r.date,
      amount: (Number(r.totalPayment) + 500).toFixed(2),
      extraPrincipal: '500',
    }));
    const a = track(paid);
    expect(Number(a.summary.differenceFromProjected)).toBeLessThan(-6000);
    expect(a.rows[0]!.extraPrincipal).toBe('500.00');
    expect(a.rows[0]!.principal).toBe(p.schedule[0]!.principal);
    expect(a.summary.paymentsRemaining).toBeLessThan(348);
    expect(a.summary.estimatedPayoffDate! < p.summary.payoffDate).toBe(true);
  });

  it('keeps lender-confirmed balances apart from the estimate', () => {
    const p = projected(LOAN);
    const base = p.schedule.slice(0, 6).map((r) => ({ date: r.date, amount: r.totalPayment }));
    const withConfirmed = base.map((x, i) =>
      i === 5 ? { ...x, confirmedBalance: '297,000.00' } : x,
    );
    const a = track(base);
    const b = track(withConfirmed);
    expect(b.rows.map((r) => r.estimatedBalance)).toEqual(a.rows.map((r) => r.estimatedBalance));
    expect(b.summary.estimatedBalance).toBe(a.summary.estimatedBalance);
    expect(b.rows[5]!.confirmedBalance).toBe('297000.00');
    expect(b.rows[5]!.confirmedMinusEstimated).toBe(
      (297000 - Number(a.rows[5]!.estimatedBalance)).toFixed(2),
    );
    expect(b.summary.latestConfirmed).toEqual({
      date: base[5]!.date,
      balance: '297000.00',
      estimatedThen: a.rows[5]!.estimatedBalance,
    });
    expect(a.summary.latestConfirmed).toBeNull();
  });

  it('warns when a split does not add up, and when a payment misses the interest', () => {
    const a = track([
      { date: '2026-02-01', amount: '1900', principal: '300', interest: '1625' },
      { date: '2026-03-01', amount: '1000' },
    ]);
    expect(a.rows[0]!.warnings[0]).toMatch(/add up to \$?1925\.00/);
    expect(a.rows[1]!.warnings.join(' ')).toMatch(/did not cover the interest/);
    expect(Number(a.rows[1]!.estimatedBalance)).toBeGreaterThan(
      Number(a.rows[0]!.estimatedBalance),
    );
  });

  it('sorts payments by date and reports missed payments against the schedule', () => {
    const p = projected(LOAN);
    const paid = [p.schedule[1]!, p.schedule[0]!].map((r) => ({
      date: r.date,
      amount: r.totalPayment,
    }));
    const a = track(paid, LOAN, '2026-06-15');
    expect(a.rows.map((r) => r.index)).toEqual([1, 0]);
    expect(a.rows[1]!.estimatedBalance).toBe(p.schedule[1]!.endingBalance);
    expect(a.summary.paymentsDueByAsOf).toBe(5);
    expect(a.summary.paymentsCompleted).toBe(2);
  });

  it('an empty tracker shows the opening balance', () => {
    const a = track([]);
    expect(a.summary.estimatedBalance).toBe('300000.00');
    expect(a.summary.paymentsRemaining).toBe(360);
    expect(a.summary.lastPaymentDate).toBeNull();
  });

  it('reports field errors', () => {
    const r = trackPayments({
      loan: LOAN,
      asOf: '2026-05-01',
      payments: [
        { date: '2025-12-01', amount: '100' },
        { date: '2026-13-01', amount: '-5' },
      ],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    const fields = r.errors.map((e) => e.field);
    expect(fields).toContain('payments.1.date');
    expect(fields).toContain('payments.1.amount');
    const r2 = trackPayments({
      loan: LOAN,
      asOf: '2026-05-01',
      payments: [{ date: '2025-12-01', amount: '100' }],
    });
    expect(!r2.ok && r2.errors[0]!.field).toBe('payments.0.date');
    const r3 = trackPayments({
      loan: { ...LOAN, termMonths: 0 },
      asOf: '2026-05-01',
      payments: [],
    });
    expect(!r3.ok && r3.errors[0]!.field.startsWith('loan.')).toBe(true);
  });
});
