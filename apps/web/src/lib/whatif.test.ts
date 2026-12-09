import { calculateLoan } from '@acp/engine';
import { describe, expect, it } from 'vitest';
import { DEFAULT_FORM, formToSearch, searchToForm, toEngineInput, type FormState } from './form';
import {
  EMPTY_SCENARIO,
  evaluateScenario,
  packScenarios,
  quickScenarios,
  unpackScenarios,
} from './whatif';

const form: FormState = {
  ...DEFAULT_FORM,
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
};

describe('what-if lab', () => {
  it('the empty scenario is the loan itself', () => {
    const base = calculateLoan(toEngineInput(form));
    const o = evaluateScenario(form, EMPTY_SCENARIO);
    expect(base.ok && o.totalInterest).toBe(base.ok ? base.result.summary.totalInterest : '');
  });

  it('every quick test runs, and none changes the original form', () => {
    const before = JSON.stringify(form);
    for (const s of quickScenarios(form)) {
      const o = evaluateScenario(form, s);
      expect(o.ok, s.name).toBe(true);
      expect(Number(o.totalInterest), s.name).toBeLessThan(408140.64);
    }
    expect(JSON.stringify(form)).toBe(before);
  });

  it('refinancing after 3 years joins the two loans exactly', () => {
    const o = evaluateScenario(form, {
      ...EMPTY_SCENARIO,
      refiAfterYears: '3',
      refiRate: '5.5',
      refiTermYears: '30',
      refiCosts: '4000',
    });
    expect(o.ok).toBe(true);
    const old = calculateLoan(toEngineInput(form));
    if (!old.ok || !o.result) throw new Error('invalid');
    const first36 = old.result.schedule.slice(0, 36);
    const interest36 = first36.reduce((a, r) => a + Number(r.interest), 0);
    expect(Number(o.totalInterest)).toBeCloseTo(
      interest36 + Number(o.result.summary.totalInterest),
      2,
    );
    expect(o.result.schedule[0]!.beginningBalance).toBe(first36.at(-1)!.endingBalance);
    expect(o.numberOfPayments).toBe(36 + 360);
  });

  it('scenarios round-trip through the URL, and the loan does too', () => {
    const list = quickScenarios(form).map((s, i) => ({ ...s, name: `${s.name}_*${i}` }));
    const back = unpackScenarios(packScenarios(list));
    expect(back.map((s) => s.name)).toEqual(
      list.map((s, i) => s.name.replace(/[_*]/g, '') || `${i}`),
    );
    expect(back.map((s) => ({ ...s, name: '' }))).toEqual(list.map((s) => ({ ...s, name: '' })));
    const withHousing = {
      ...form,
      propertyTaxPercent: '1.4',
      insuranceAnnual: '2100',
      pmiPercent: '0.7',
      hoaMonthly: '75',
      targetDate: '2045-01-01',
    };
    expect(searchToForm(formToSearch(withHousing))).toEqual(withHousing);
  });
});
