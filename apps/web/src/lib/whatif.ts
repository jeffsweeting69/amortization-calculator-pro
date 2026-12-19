import {
  addMonths,
  calculateLoan,
  d,
  money,
  roundMoney,
  type FieldError,
  type LoanResult,
} from '@acp/engine';
import { toEngineInput, withFirstPaymentKept, type FormState } from './form';

/**
 * A what-if scenario: a named set of changes applied to a copy of the original loan. Empty text
 * means "no change". The original form is never modified; every scenario is a separate engine run.
 */
export interface WhatIfScenario {
  name: string;
  /** Added to every payment. */
  extraPayment: string;
  lumpAmount: string;
  lumpDate: string;
  /** One extra payment a year (amount), on the anniversary of the first payment. */
  annualExtra: string;
  /** A different interest rate for the whole loan. */
  rate: string;
  /** A different term, in years. */
  termYears: string;
  /** Pay half the monthly payment every two weeks. */
  biweekly: '' | 'yes';
  /** Refinance after this many years into a new loan. */
  refiAfterYears: string;
  refiRate: string;
  refiTermYears: string;
  refiCosts: string;
}

export const EMPTY_SCENARIO: WhatIfScenario = {
  name: '',
  extraPayment: '',
  lumpAmount: '',
  lumpDate: '',
  annualExtra: '',
  rate: '',
  termYears: '',
  biweekly: '',
  refiAfterYears: '',
  refiRate: '',
  refiTermYears: '',
  refiCosts: '',
};

const FIELDS = Object.keys(EMPTY_SCENARIO) as (keyof WhatIfScenario)[];

/** The seven quick tests from the spec, each a one-change scenario. */
export function quickScenarios(form: FormState): WhatIfScenario[] {
  const shorter = Math.max(5, Number(form.termYears || 30) - 10);
  return [
    { ...EMPTY_SCENARIO, name: 'Pay $100 more each month', extraPayment: '100' },
    {
      ...EMPTY_SCENARIO,
      name: '$5,000 lump sum',
      lumpAmount: '5000',
      lumpDate: addMonths(form.firstPaymentDate, 11),
    },
    {
      ...EMPTY_SCENARIO,
      name: 'Rate 1 point lower',
      rate: String(Math.max(0, Number(form.rate) - 1)),
    },
    {
      ...EMPTY_SCENARIO,
      name: 'Refinance after 3 years',
      refiAfterYears: '3',
      refiRate: String(Math.max(0, Number(form.rate) - 1)),
      refiTermYears: form.termYears,
      refiCosts: '4000',
    },
    { ...EMPTY_SCENARIO, name: `${shorter}-year term`, termYears: String(shorter) },
    { ...EMPTY_SCENARIO, name: 'Biweekly payments', biweekly: 'yes' },
    { ...EMPTY_SCENARIO, name: 'One extra payment a year', annualExtra: 'payment' },
  ];
}

export interface WhatIfOutcome {
  ok: boolean;
  errors: FieldError[];
  /** First regular payment, and the payment after a refinance when there is one. */
  payment: string;
  paymentAfterRefinance: string | null;
  totalInterest: string;
  /** Payments plus fees, including refinance costs. */
  totalCost: string;
  payoffDate: string;
  numberOfPayments: number;
  result: LoanResult | null;
}

const fail = (errors: FieldError[]): WhatIfOutcome => ({
  ok: false,
  errors,
  payment: '',
  paymentAfterRefinance: null,
  totalInterest: '',
  totalCost: '',
  payoffDate: '',
  numberOfPayments: 0,
  result: null,
});

/** Runs one scenario against the original loan's form. */
export function evaluateScenario(form: FormState, s: WhatIfScenario): WhatIfOutcome {
  const f: FormState = structuredClone(form);
  if (s.rate.trim()) f.rate = s.rate;
  if (s.termYears.trim()) {
    f.termYears = s.termYears;
    f.termExtraMonths = '0';
  }
  if (s.extraPayment.trim())
    f.recurring = [
      ...f.recurring,
      {
        amount: s.extraPayment,
        frequency: 'per-payment',
        startDate: f.firstPaymentDate,
        endDate: '',
        increaseKind: 'none',
        increaseValue: '0',
      },
    ];
  if (s.lumpAmount.trim())
    f.lumpSums = [...f.lumpSums, { date: s.lumpDate || f.firstPaymentDate, amount: s.lumpAmount }];

  const plain = calculateLoan(
    toEngineInput({ ...f, recurring: [], lumpSums: [], strategy: 'none' }, false),
  );
  if (!plain.ok) return fail(plain.errors);
  if (s.annualExtra.trim()) {
    const amount =
      s.annualExtra === 'payment' ? plain.result.summary.regularPayment : s.annualExtra;
    f.recurring = [
      ...f.recurring,
      {
        amount,
        frequency: 'annual',
        startDate: addMonths(f.firstPaymentDate, 11),
        endDate: '',
        increaseKind: 'none',
        increaseValue: '0',
      },
    ];
  }
  let input = toEngineInput(f, true);
  if (s.biweekly === 'yes') {
    if (f.frequency !== 'monthly')
      return fail([{ field: 'biweekly', message: 'Biweekly payments start from a monthly loan' }]);
    input = {
      ...input,
      frequency: 'biweekly',
      firstPaymentDate:
        withFirstPaymentKept(f, { frequency: 'biweekly' }).firstPaymentDate ?? f.firstPaymentDate,
      paymentOverride: money(roundMoney(d(plain.result.summary.regularPayment).div(2), 'up')),
    };
  }
  const first = calculateLoan(input);
  if (!first.ok) return fail(first.errors);
  const r = first.result;
  if (!r.valid)
    return fail([{ field: 'input', message: 'This scenario failed its accuracy checks' }]);

  if (!s.refiAfterYears.trim())
    return {
      ok: true,
      errors: [],
      payment: r.summary.regularPayment,
      paymentAfterRefinance: null,
      totalInterest: r.summary.totalInterest,
      totalCost: r.summary.totalLoanCost,
      payoffDate: r.summary.payoffDate,
      numberOfPayments: r.summary.numberOfPayments,
      result: r,
    };

  // Refinance: the old loan runs until the refinance date, then the remaining balance is repaid
  // by a new loan starting that day. Costs are paid in cash at closing.
  const years = Number(s.refiAfterYears);
  if (!Number.isInteger(years) || years < 1)
    return fail([
      { field: 'refiAfterYears', message: 'Refinance after a whole number of years, at least 1' },
    ]);
  const refiDate = addMonths(r.input.startDate, years * 12);
  const before = r.schedule.filter((x) => x.date <= refiDate);
  const balance = before.at(-1)?.endingBalance ?? r.schedule[0]!.beginningBalance;
  if (d(balance).isZero())
    return fail([{ field: 'refiAfterYears', message: 'The loan is already paid off by then' }]);
  const second = calculateLoan({
    loanType: r.input.loanType,
    loanAmount: balance,
    annualRatePercent: s.refiRate || f.rate,
    termMonths: Math.round(Number(s.refiTermYears || f.termYears) * 12),
    startDate: refiDate,
    firstPaymentDate: addMonths(refiDate, 1),
    originationFees: s.refiCosts || '0',
  });
  if (!second.ok)
    return fail(
      second.errors.map((e) => ({ field: `refi.${e.field}`, message: `New loan: ${e.message}` })),
    );
  const n = second.result;
  const sum = (rows: typeof before, k: 'interest' | 'totalPayment') =>
    rows.reduce((a, x) => a.plus(x[k]), d(0));
  return {
    ok: true,
    errors: [],
    payment: r.summary.regularPayment,
    paymentAfterRefinance: n.summary.regularPayment,
    totalInterest: money(sum(before, 'interest').plus(n.summary.totalInterest)),
    totalCost: money(
      sum(before, 'totalPayment').plus(r.summary.originationFees).plus(n.summary.totalLoanCost),
    ),
    payoffDate: n.summary.payoffDate,
    numberOfPayments:
      before.filter((x) => x.paymentNumber !== null).length + n.summary.numberOfPayments,
    result: n,
  };
}

/* URL packing: scenarios separated by "_", fields by "*". Text is stripped of both. */
export function packScenarios(list: WhatIfScenario[]): string {
  return list.map((s) => FIELDS.map((k) => s[k].replace(/[_*]/g, '')).join('*')).join('_');
}

export function unpackScenarios(text: string | null): WhatIfScenario[] {
  if (!text) return [];
  return text
    .split('_')
    .slice(0, 12)
    .map((chunk) => {
      const parts = chunk.split('*');
      const s = { ...EMPTY_SCENARIO };
      FIELDS.forEach((k, i) => {
        const v = parts[i] ?? '';
        if (k === 'biweekly') s.biweekly = v === 'yes' ? 'yes' : '';
        else s[k] = v.slice(0, 80);
      });
      return s;
    });
}
