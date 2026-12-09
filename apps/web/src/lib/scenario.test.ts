import { describe, expect, it } from 'vitest';
import { DEFAULT_FORM, formToSearch, searchToForm, type FormState } from './form';
import { computeScenario } from './scenario';
import { matchesSearch, sortRows, summarize } from './schedule';

const form: FormState = {
  ...DEFAULT_FORM,
  loanAmount: '200000',
  downPayment: '0',
  rate: '6',
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
};

function ok(s: ReturnType<typeof computeScenario>) {
  if (!s.outcome.ok) throw new Error(JSON.stringify(s.outcome.errors));
  return s.outcome.result;
}

describe('scenario', () => {
  it('has no comparison without extra payments', () => {
    const s = computeScenario(form);
    expect(s.comparison).toBeNull();
    expect(ok(s).summary.regularPayment).toBe('1199.10');
  });

  it('compares $100 a month extra against the loan as written', () => {
    const s = computeScenario({
      ...form,
      recurring: [
        {
          amount: '100',
          frequency: 'per-payment',
          startDate: '2026-02-01',
          endDate: '',
          increaseKind: 'none',
          increaseValue: '0',
        },
      ],
    });
    expect(s.comparison?.originalNumberOfPayments).toBe(360);
    expect(s.comparison?.newNumberOfPayments).toBe(295);
    expect(s.comparison?.interestSaved).toBe('49138.85');
    expect(s.original?.summary.totalExtraPayments).toBe('0.00');
  });

  it('accelerated biweekly pays half the monthly payment every two weeks', () => {
    const s = computeScenario({ ...form, strategy: 'accelerated-biweekly' });
    const r = ok(s);
    expect(s.acceleratedPayment).toBe('599.55');
    expect(r.input.frequency).toBe('biweekly');
    expect(r.summary.regularPayment).toBe('599.55');
    // About one extra monthly payment a year: a 30-year loan ends roughly 5 to 6 years early.
    expect(s.comparison!.timeSaved.months).toBeGreaterThanOrEqual(60);
    expect(s.comparison!.timeSaved.months).toBeLessThanOrEqual(78);
    expect(Number(s.comparison!.interestSaved)).toBeGreaterThan(0);
  });

  it('accelerated weekly pays a quarter of the monthly payment, rounded up', () => {
    const s = computeScenario({ ...form, strategy: 'accelerated-weekly' });
    expect(s.acceleratedPayment).toBe('299.78');
    expect(ok(s).input.frequency).toBe('weekly');
  });

  it('explains why a strategy does not apply to a non-monthly loan', () => {
    const s = computeScenario({ ...form, frequency: 'biweekly', strategy: 'accelerated-biweekly' });
    expect(s.strategyNote).toMatch(/monthly/);
    expect(s.acceleratedPayment).toBeNull();
  });

  it('can ignore prepayments for the plain loan calculator', () => {
    const s = computeScenario({ ...form, strategy: 'accelerated-weekly' }, false);
    expect(ok(s).input.frequency).toBe('monthly');
    expect(s.comparison).toBeNull();
  });

  it('keeps extra payments in the URL', () => {
    const f: FormState = {
      ...form,
      extraApplication: 'principal-on-date',
      strategy: 'accelerated-biweekly',
      recurring: [
        {
          amount: '50',
          frequency: 'annual',
          startDate: '2027-01-15',
          endDate: '2030-01-15',
          increaseKind: 'percent',
          increaseValue: '3',
        },
      ],
      lumpSums: [
        { date: '2028-06-01', amount: '5000' },
        { date: '2029-06-01', amount: '2500' },
      ],
    };
    expect(searchToForm(formToSearch(f))).toEqual(f);
  });

  it('drops separators that would corrupt the packed URL lists', () => {
    const f: FormState = { ...form, lumpSums: [{ date: '2028-06-01', amount: '5_0*0' }] };
    expect(searchToForm(formToSearch(f))!.lumpSums).toEqual([
      { date: '2028-06-01', amount: '500' },
    ]);
  });
});

describe('schedule helpers', () => {
  const r = ok(computeScenario({ ...form, lumpSums: [{ date: '2027-06-01', amount: '10000' }] }));

  it('annual totals add up to the loan totals', () => {
    const years = summarize(r.schedule, 'year');
    expect(years[0]!.period).toBe('2026');
    expect(years[0]!.payments).toBe(11);
    const interest = years.reduce((a, y) => a + Math.round(Number(y.interest) * 100), 0);
    expect((interest / 100).toFixed(2)).toBe(r.summary.totalInterest);
    expect(years.at(-1)!.endingBalance).toBe('0.00');
    expect(years.find((y) => y.period === '2027')!.additional).toBe('10000.00');
  });

  it('monthly summaries have one entry per month for a monthly loan', () => {
    expect(summarize(r.schedule, 'month')).toHaveLength(r.schedule.length);
  });

  it('sorts by amount and keeps ties in schedule order', () => {
    const byInterest = sortRows(r.schedule, 'interest', 'desc');
    expect(byInterest[0]!.number).toBe(1);
    const asc = sortRows(r.schedule, 'totalPayment', 'asc');
    expect(Number(asc[0]!.totalPayment)).toBeLessThanOrEqual(Number(asc[1]!.totalPayment));
  });

  it('finds rows by payment number, date and amount', () => {
    expect(r.schedule.filter((x) => matchesSearch(x, '#12')).map((x) => x.paymentNumber)).toEqual([
      12,
    ]);
    expect(r.schedule.filter((x) => matchesSearch(x, '2027-06')).length).toBe(1);
    expect(r.schedule.some((x) => matchesSearch(x, '$11,199.10'))).toBe(true);
    expect(r.schedule.filter((x) => matchesSearch(x, 'hello'))).toHaveLength(0);
  });
});
