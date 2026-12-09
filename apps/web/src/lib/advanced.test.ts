import { addMonths, calculateLoan } from '@acp/engine';
import { describe, expect, it } from 'vitest';
import { compareScenarios, highestPayment, variantPreset, type AdvancedVariant } from './advanced';
import {
  DEFAULT_FORM,
  errorsByField,
  formToSearch,
  searchToForm,
  toEngineInput,
  type FormState,
} from './form';

const VARIANTS: AdvancedVariant[] = [
  'variable',
  'interest-only',
  'balloon',
  'recast',
  'negam',
  'daily',
  'custom',
];
const first = DEFAULT_FORM.firstPaymentDate;
const preset = (v: AdvancedVariant): FormState => ({ ...DEFAULT_FORM, ...variantPreset(v, first) });

describe('advanced calculators', () => {
  it.each(VARIANTS)('%s example is a valid, checked loan with every comparison valid', (v) => {
    const cols = compareScenarios(v, preset(v));
    expect(cols.filter((c) => c.isYours)).toHaveLength(1);
    for (const c of cols) {
      expect(c.outcome.ok, `${v}: ${c.label}`).toBe(true);
      expect(c.outcome.ok && c.outcome.result.valid, `${v}: ${c.label}`).toBe(true);
    }
  });

  it('every structure round-trips through the URL', () => {
    const form: FormState = {
      ...DEFAULT_FORM,
      rateMode: 'arm',
      armFixedMonths: '84',
      armFloor: '3',
      compareFixedRate: '6.25',
      rateChanges: [{ date: '2028-02-01', rate: '7.1' }],
      indexChanges: [{ date: '2031-02-01', index: '5.5' }],
      interestOnlyMonths: '24',
      amortizationYears: '40',
      negAm: 'on',
      negAmStartPayment: '900',
      deferrals: [{ startDate: '2027-02-01', months: '3', interest: 'waive' }],
      steps: [{ fromPayment: '13', amount: '2100' }],
      recasts: [{ date: '2029-02-01', amount: '20000', fee: '300' }],
      paymentDates: [{ paymentNumber: '4', date: '2026-05-09' }],
    };
    expect(searchToForm(formToSearch(form))).toEqual(form);
  });

  it('an interest-only loan pays interest only, then jumps', () => {
    const r = calculateLoan(
      toEngineInput({
        ...DEFAULT_FORM,
        loanAmount: '500000',
        downPayment: '0',
        interestOnlyMonths: '120',
      }),
    );
    if (!r.ok) throw new Error('invalid');
    expect(r.result.summary.initialPayment).toBe('2708.33');
    expect(highestPayment(r.result)).toBe('3727.87');
  });

  it('recast lowers the payment and keeps the payoff date', () => {
    const [none, prepay, recast] = compareScenarios('recast', preset('recast')).map((c) =>
      c.outcome.ok ? c.outcome.result.summary : null,
    );
    expect(recast!.payoffDate).toBe(none!.payoffDate);
    expect(Number(recast!.paymentChanges.at(-1)!.payment)).toBeLessThan(
      Number(none!.regularPayment),
    );
    expect(prepay!.payoffDate < none!.payoffDate).toBe(true);
    expect(Number(prepay!.totalInterest)).toBeLessThan(Number(recast!.totalInterest));
  });

  it('the ARM worst case reaches the lifetime cap', () => {
    const cols = compareScenarios('variable', preset('variable'));
    const worst = cols.find((c) => c.label === 'Worst case')!;
    if (!worst.outcome.ok) throw new Error('invalid');
    expect(worst.outcome.result.summary.highestRatePercent).toBe('10.750');
  });

  it('a late payment costs more interest with daily simple interest', () => {
    const [onTime, late] = compareScenarios('daily', preset('daily')).map((c) =>
      c.outcome.ok ? Number(c.outcome.result.summary.totalInterest) : NaN,
    );
    expect(late!).toBeGreaterThan(onTime!);
  });

  it('maps advanced engine errors to their form fields', () => {
    const errs = (f: Partial<FormState>) => {
      const r = calculateLoan(toEngineInput({ ...DEFAULT_FORM, ...f }));
      if (r.ok) throw new Error('expected errors');
      return errorsByField(r.errors);
    };
    expect(errs({ interestOnlyMonths: '400' }).interestOnlyMonths).toBeDefined();
    expect(errs({ rateMode: 'arm', armMargin: 'x' }).armMargin).toBeDefined();
    expect(errs({ negAm: 'on', negAmStartPayment: '' }).negAmStartPayment).toBeDefined();
    expect(errs({ amortizationYears: '20' }).amortizationYears).toBeDefined();
    expect(
      errs({ rateMode: 'changes', rateChanges: [{ date: '2000-01-01', rate: '5' }] })[
        'rateChanges.0.date'
      ],
    ).toBeDefined();
    expect(
      errs({ recasts: [{ date: addMonths(first, 12), amount: '-5', fee: '0' }] })[
        'recasts.0.amount'
      ],
    ).toBeDefined();
  });
});
