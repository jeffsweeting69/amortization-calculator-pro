import {
  addMonths,
  type ExtraApplication,
  type ExtraFrequency,
  type FieldError,
  type Frequency,
  type LoanType,
  type LoanInputRaw,
} from '@acp/engine';

export interface RecurringExtraForm {
  amount: string;
  frequency: ExtraFrequency;
  startDate: string;
  endDate: string;
  increaseKind: 'none' | 'amount' | 'percent';
  increaseValue: string;
}

export interface LumpSumForm {
  date: string;
  amount: string;
}

/** Paying the monthly payment on a faster schedule. Only offered for monthly loans. */
export type PaymentStrategy = 'none' | 'accelerated-biweekly' | 'accelerated-weekly';

/** Text fields of the form; the extra-payment lists are kept separately below. */
export interface BaseFormState {
  name: string;
  loanType: LoanType;
  loanAmount: string;
  downPayment: string;
  rate: string;
  statedApr: string;
  termYears: string;
  termExtraMonths: string;
  startDate: string;
  firstPaymentDate: string;
  frequency: Frequency;
  originationFees: string;
  financedFees: string;
  balloonAmount: string;
  gracePeriodMonths: string;
  accrualMethod: 'standard' | 'monthly-30-360' | 'actual-days';
  dayCount: '30/360' | 'actual/365' | 'actual/360' | 'actual/actual';
  interestRounding: 'half-up' | 'half-even' | 'up' | 'down';
  paymentRounding: 'nearest' | 'up';
  extraApplication: ExtraApplication;
  strategy: PaymentStrategy;
}

/** What the form holds: raw text as typed, so nothing is lost before validation. */
export interface FormState extends BaseFormState {
  recurring: RecurringExtraForm[];
  lumpSums: LumpSumForm[];
}

/** Example starting values. Users replace them; nothing here claims to be a market rate. */
export const DEFAULT_FORM: FormState = {
  name: '',
  loanType: 'mortgage',
  loanAmount: '400000',
  downPayment: '80000',
  rate: '6.5',
  statedApr: '',
  termYears: '30',
  termExtraMonths: '0',
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
  frequency: 'monthly',
  originationFees: '0',
  financedFees: '0',
  balloonAmount: '0',
  gracePeriodMonths: '0',
  accrualMethod: 'standard',
  dayCount: 'actual/365',
  interestRounding: 'half-up',
  paymentRounding: 'nearest',
  extraApplication: 'with-scheduled-payment',
  strategy: 'none',
  recurring: [],
  lumpSums: [],
};

export function newRecurringExtra(startDate: string): RecurringExtraForm {
  return {
    amount: '100',
    frequency: 'per-payment',
    startDate,
    endDate: '',
    increaseKind: 'none',
    increaseValue: '0',
  };
}

/** Typical terms by loan type. Only the term changes; rates are always the user's. */
export const LOAN_TYPE_PRESETS: Record<LoanType, { label: string; termYears: number }> = {
  mortgage: { label: 'Mortgage', termYears: 30 },
  auto: { label: 'Auto loan', termYears: 5 },
  personal: { label: 'Personal loan', termYears: 3 },
  student: { label: 'Student loan', termYears: 10 },
  business: { label: 'Business loan', termYears: 7 },
  'home-equity': { label: 'Home equity loan', termYears: 15 },
  'fixed-installment': { label: 'Fixed-rate installment loan', termYears: 5 },
  custom: { label: 'Custom loan', termYears: 5 },
};

/** Start today and pay one month later: used on first visit when the URL carries no loan. */
export function todayDefaults(today: string): Pick<FormState, 'startDate' | 'firstPaymentDate'> {
  return { startDate: today, firstPaymentDate: addMonths(today, 1) };
}

function toInt(v: string): number {
  const t = v.trim();
  return /^\d+$/.test(t) ? Number(t) : Number.NaN;
}

/** The loan as the engine sees it. `withExtras: false` gives the loan as written, with no extra payments. */
export function toEngineInput(f: FormState, withExtras = true): LoanInputRaw {
  const years = toInt(f.termYears || '0');
  const months = toInt(f.termExtraMonths || '0');
  return {
    name: f.name,
    loanType: f.loanType,
    loanAmount: f.loanAmount,
    downPayment: f.downPayment,
    annualRatePercent: f.rate,
    ...(f.statedApr.trim() ? { statedAprPercent: f.statedApr } : {}),
    termMonths: years * 12 + months,
    startDate: f.startDate,
    firstPaymentDate: f.firstPaymentDate,
    frequency: f.frequency,
    originationFees: f.originationFees,
    financedFees: f.financedFees,
    balloonAmount: f.balloonAmount,
    gracePeriodMonths: toInt(f.gracePeriodMonths || '0'),
    accrualMethod: f.accrualMethod,
    dayCount: f.dayCount,
    interestRounding: f.interestRounding,
    paymentRounding: f.paymentRounding,
    ...(withExtras
      ? {
          extraApplication: f.extraApplication,
          recurringExtras: f.recurring.map((x) => ({
            amount: x.amount,
            frequency: x.frequency,
            startDate: x.startDate,
            ...(x.endDate.trim() ? { endDate: x.endDate } : {}),
            increaseKind: x.increaseKind,
            increaseValue: x.increaseValue || '0',
          })),
          oneTimeExtras: f.lumpSums.map((x) => ({ date: x.date, amount: x.amount })),
        }
      : {}),
  };
}

/** True when the form has any extra payment or a faster payment schedule. */
export function hasPrepayments(f: FormState): boolean {
  return f.recurring.length > 0 || f.lumpSums.length > 0 || f.strategy !== 'none';
}

const ENGINE_TO_FORM: Record<string, keyof FormState> = {
  annualRatePercent: 'rate',
  statedAprPercent: 'statedApr',
  termMonths: 'termYears',
};

/**
 * Groups engine errors by the form field that shows them. Extra-payment errors keep the
 * engine's path, such as "recurringExtras.0.amount" or "oneTimeExtras.2.date".
 */
export function errorsByField(errors: FieldError[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of errors) {
    const key = ENGINE_TO_FORM[e.field] ?? e.field;
    out[key] ??=
      e.message.startsWith('Invalid input') && key === 'termYears'
        ? 'Term must be whole years and months'
        : e.message;
  }
  return out;
}

/* URL state: a calculation can be bookmarked or shared with no account and no server. */
const URL_KEYS: Record<keyof BaseFormState, string> = {
  name: 'n',
  loanType: 'lt',
  loanAmount: 'a',
  downPayment: 'dp',
  rate: 'r',
  statedApr: 'apr',
  termYears: 'ty',
  termExtraMonths: 'tm',
  startDate: 'sd',
  firstPaymentDate: 'fp',
  frequency: 'f',
  originationFees: 'of',
  financedFees: 'ff',
  balloonAmount: 'b',
  gracePeriodMonths: 'g',
  accrualMethod: 'am',
  dayCount: 'dc',
  interestRounding: 'ir',
  paymentRounding: 'pr',
  extraApplication: 'xa',
  strategy: 'st',
};

/* Lists are packed as items separated by "_", with fields separated by "*": characters URLs keep as-is. */
const RECURRING_FIELDS = [
  'amount',
  'frequency',
  'startDate',
  'endDate',
  'increaseKind',
  'increaseValue',
] as const;
const LUMP_FIELDS = ['date', 'amount'] as const;
const MAX_RECURRING = 10;
const MAX_LUMP_SUMS = 240;

function pack<T>(items: T[], fields: readonly (keyof T)[]): string {
  return items
    .map((x) => fields.map((k) => String(x[k]).replace(/[_*]/g, '')).join('*'))
    .join('_');
}

function unpack<T>(text: string, fields: readonly (keyof T)[], max: number): T[] {
  if (!text) return [];
  return text
    .split('_')
    .slice(0, max)
    .map((item) => {
      const parts = item.split('*');
      return Object.fromEntries(fields.map((k, i) => [k, (parts[i] ?? '').slice(0, 20)])) as T;
    });
}

export function formToSearch(f: FormState): string {
  const params = new URLSearchParams();
  (Object.keys(URL_KEYS) as (keyof BaseFormState)[]).forEach((k) => {
    if (f[k] !== DEFAULT_FORM[k] || k === 'startDate' || k === 'firstPaymentDate')
      params.set(URL_KEYS[k], String(f[k]));
  });
  if (f.recurring.length) params.set('re', pack(f.recurring, RECURRING_FIELDS));
  if (f.lumpSums.length) params.set('ls', pack(f.lumpSums, LUMP_FIELDS));
  return params.toString();
}

/** Reads a form from a query string. Unknown keys are ignored; values are validated later by the engine. */
export function searchToForm(search: string): FormState | null {
  const params = new URLSearchParams(search);
  if (!params.has(URL_KEYS.loanAmount) && !params.has(URL_KEYS.startDate)) return null;
  const form: FormState = { ...DEFAULT_FORM };
  (Object.keys(URL_KEYS) as (keyof BaseFormState)[]).forEach((k) => {
    const v = params.get(URL_KEYS[k]);
    if (v !== null) (form as unknown as Record<string, string>)[k] = v.slice(0, 80);
  });
  form.recurring = unpack<RecurringExtraForm>(
    params.get('re') ?? '',
    RECURRING_FIELDS,
    MAX_RECURRING,
  );
  form.lumpSums = unpack<LumpSumForm>(params.get('ls') ?? '', LUMP_FIELDS, MAX_LUMP_SUMS);
  return form;
}
