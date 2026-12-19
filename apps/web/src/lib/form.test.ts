import { calculateLoan } from '@acp/engine';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FORM,
  errorsByField,
  formToSearch,
  searchToForm,
  toEngineInput,
  withFirstPaymentKept,
} from './form';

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

describe('first payment date follows the schedule', () => {
  const form = { ...DEFAULT_FORM, startDate: '2026-01-01', firstPaymentDate: '2026-02-01' };

  it('moves to one period after the start when the frequency changes', () => {
    expect(withFirstPaymentKept(form, { frequency: 'biweekly' })).toEqual({
      frequency: 'biweekly',
      firstPaymentDate: '2026-01-15',
    });
    expect(withFirstPaymentKept(form, { frequency: 'annual' }).firstPaymentDate).toBe('2027-01-01');
  });

  it('moves with the start date', () => {
    expect(withFirstPaymentKept(form, { startDate: '2026-03-10' }).firstPaymentDate).toBe(
      '2026-04-10',
    );
  });

  it('leaves a first payment date the user chose alone', () => {
    const custom = { ...form, firstPaymentDate: '2026-02-20' };
    expect(withFirstPaymentKept(custom, { frequency: 'weekly' })).toEqual({ frequency: 'weekly' });
  });
});
