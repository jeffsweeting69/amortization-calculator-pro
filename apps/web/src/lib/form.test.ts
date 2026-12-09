import { calculateLoan } from '@acp/engine';
import { describe, expect, it } from 'vitest';
import { DEFAULT_FORM, errorsByField, formToSearch, searchToForm, toEngineInput } from './form';

describe('form mapping', () => {
  it('default form produces a valid loan', () => {
    const r = calculateLoan(toEngineInput(DEFAULT_FORM));
    expect(r.ok && r.result.valid).toBe(true);
    expect(r.ok && r.result.summary.regularPayment).toBe('2022.62');
  });

  it('round-trips through the URL', () => {
    const form = {
      ...DEFAULT_FORM,
      loanAmount: '25000',
      rate: '7.9',
      frequency: 'biweekly' as const,
      name: 'Car & truck',
    };
    expect(searchToForm(formToSearch(form))).toEqual(form);
  });

  it('ignores a URL without a loan', () => {
    expect(searchToForm('utm_source=x')).toBeNull();
  });

  it('maps engine errors to form fields', () => {
    const r = calculateLoan(toEngineInput({ ...DEFAULT_FORM, rate: 'abc', termYears: 'x' }));
    if (r.ok) throw new Error('expected errors');
    const errs = errorsByField(r.errors);
    expect(errs.rate).toMatch(/number/);
    expect(errs.termYears).toBeDefined();
  });
});
