import { describe, expect, it } from 'vitest';
import { DEFAULT_FORM, type FormState } from './form';
import { monthlySeries, yearlySeries } from './chartData';
import { computeScenario } from './scenario';

const form: FormState = {
  ...DEFAULT_FORM,
  loanAmount: '200000',
  downPayment: '0',
  rate: '6',
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
  lumpSums: [{ date: '2030-01-01', amount: '20000' }],
};

describe('chart data', () => {
  const s = computeScenario(form);
  if (!s.outcome.ok) throw new Error('bad');
  const r = s.outcome.result;
  const points = monthlySeries(r, s.original);

  it('covers the original loan to its end, with the paid-off loan held at zero', () => {
    expect(points[0]!.month).toBe('2026-02');
    expect(points.at(-1)!.month).toBe('2056-01');
    expect(points.at(-1)!.balance).toBe(0);
    expect(points.at(-1)!.originalBalance).toBe(0);
    expect(points.at(-1)!.cumulativeInterest).toBe(Number(r.summary.totalInterest));
    expect(points.at(-1)!.originalCumulativeInterest).toBe(
      Number(s.original!.summary.totalInterest),
    );
    expect(points.every((p) => Number.isFinite(p.balance))).toBe(true);
  });

  it('yearly principal and interest add up to the loan totals', () => {
    const years = yearlySeries(points);
    const principal = years.reduce((a, y) => a + y.principal, 0);
    const interest = years.reduce((a, y) => a + y.interest, 0);
    expect(principal.toFixed(2)).toBe(r.summary.totalPrincipal);
    expect(interest.toFixed(2)).toBe(r.summary.totalInterest);
  });

  it('works for quarterly loans with months that have no payment', () => {
    const q = computeScenario({ ...form, frequency: 'quarterly', lumpSums: [] });
    if (!q.outcome.ok) throw new Error('bad');
    const pts = monthlySeries(q.outcome.result);
    expect(pts).toHaveLength(q.outcome.result.schedule.length);
    expect(pts.at(-1)!.balance).toBe(0);
  });
});
