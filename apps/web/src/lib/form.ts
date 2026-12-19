import {
  addMonths,
  isValidIso,
  periodAfter,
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

export interface RateChangeForm {
  date: string;
  rate: string;
}
export interface IndexChangeForm {
  date: string;
  index: string;
}
export interface DeferralForm {
  startDate: string;
  months: string;
  interest: 'capitalize' | 'waive';
}
export interface StepForm {
  fromPayment: string;
  amount: string;
}
export interface RecastForm {
  date: string;
  amount: string;
  fee: string;
}
export interface PaymentDateForm {
  paymentNumber: string;
  date: string;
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
  accrualMethod: 'standard' | 'monthly-30-360' | 'actual-days' | 'daily-simple';
  dayCount: '30/360' | 'actual/365' | 'actual/360' | 'actual/actual';
  interestRounding: 'half-up' | 'half-even' | 'up' | 'down';
  paymentRounding: 'nearest' | 'up';
  extraApplication: ExtraApplication;
  strategy: PaymentStrategy;
  /* Phase 3 structures. Empty text means "not used". */
  rateMode: 'fixed' | 'changes' | 'arm';
  rateChangePayment: 'recalculate' | 'keep';
  armFixedMonths: string;
  armAdjustMonths: string;
  armIndex: string;
  armMargin: string;
  armInitialCap: string;
  armPeriodicCap: string;
  armLifetimeCap: string;
  armFloor: string;
  armStep: string;
  /** Fixed rate to compare an adjustable loan with. */
  compareFixedRate: string;
  interestOnlyMonths: string;
  /** Balloon loans: years the payment is calculated over (longer than the term). */
  amortizationYears: string;
  negAm: 'off' | 'on';
  negAmStartPayment: string;
  negAmIncreaseCap: string;
  negAmBalanceCap: string;
  negAmRecastMonths: string;
  /* Phase 4: housing costs (mortgage calculator) and goals. */
  /** Annual property tax, percent of the home price. */
  propertyTaxPercent: string;
  /** Homeowners insurance, dollars a year. */
  insuranceAnnual: string;
  /** PMI, annual percent of the loan; charged only above 80% loan-to-value. */
  pmiPercent: string;
  hoaMonthly: string;
  /** Target payoff date (target payoff calculator). */
  targetDate: string;
}

/** What the form holds: raw text as typed, so nothing is lost before validation. */
export interface FormState extends BaseFormState {
  recurring: RecurringExtraForm[];
  lumpSums: LumpSumForm[];
  rateChanges: RateChangeForm[];
  indexChanges: IndexChangeForm[];
  deferrals: DeferralForm[];
  steps: StepForm[];
  recasts: RecastForm[];
  paymentDates: PaymentDateForm[];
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
  rateMode: 'fixed',
  rateChangePayment: 'recalculate',
  armFixedMonths: '60',
  armAdjustMonths: '12',
  armIndex: '4.25',
  armMargin: '2.75',
  armInitialCap: '2',
  armPeriodicCap: '1',
  armLifetimeCap: '5',
  armFloor: '',
  armStep: '0.125',
  compareFixedRate: '',
  interestOnlyMonths: '0',
  amortizationYears: '',
  negAm: 'off',
  negAmStartPayment: '',
  negAmIncreaseCap: '7.5',
  negAmBalanceCap: '110',
  negAmRecastMonths: '60',
  propertyTaxPercent: '1.1',
  insuranceAnnual: '1800',
  pmiPercent: '0.5',
  hoaMonthly: '0',
  targetDate: '',
  recurring: [],
  lumpSums: [],
  rateChanges: [],
  indexChanges: [],
  deferrals: [],
  steps: [],
  recasts: [],
  paymentDates: [],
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

/**
 * Keeps the first payment one regular period after the start date when the start date or the
 * payment frequency changes, unless the user has set a first payment date of their own.
 * A first payment a month out on a weekly or yearly loan would otherwise model the wrong first period.
 */
export function withFirstPaymentKept(
  form: FormState,
  patch: Partial<FormState>,
): Partial<FormState> {
  if (patch.firstPaymentDate !== undefined) return patch;
  if (patch.startDate === undefined && patch.frequency === undefined) return patch;
  const regular =
    isValidIso(form.startDate) &&
    form.firstPaymentDate === periodAfter(form.startDate, form.frequency);
  const start = patch.startDate ?? form.startDate;
  if (!regular || !isValidIso(start)) return patch;
  return { ...patch, firstPaymentDate: periodAfter(start, patch.frequency ?? form.frequency) };
}

/** Start today and pay one month later: used on first visit when the URL carries no loan. */
export function todayDefaults(today: string): Pick<FormState, 'startDate' | 'firstPaymentDate'> {
  return { startDate: today, firstPaymentDate: addMonths(today, 1) };
}

function toInt(v: string): number {
  const t = v.trim();
  return /^\d+$/.test(t) ? Number(t) : Number.NaN;
}

/** The Phase 3 structures as engine input. They describe the loan itself, so every page applies them. */
export function structureInput(f: FormState): Partial<LoanInputRaw> {
  const out: Partial<LoanInputRaw> = {};
  if (f.rateMode === 'changes') {
    out.rateChanges = f.rateChanges.map((c) => ({ date: c.date, ratePercent: c.rate }));
    out.rateChangePayment = f.rateChangePayment;
  }
  if (f.rateMode === 'arm') {
    out.arm = {
      initialFixedMonths: toInt(f.armFixedMonths),
      adjustEveryMonths: toInt(f.armAdjustMonths),
      indexPercent: f.armIndex,
      marginPercent: f.armMargin,
      initialCapPercent: f.armInitialCap,
      periodicCapPercent: f.armPeriodicCap,
      lifetimeCapPercent: f.armLifetimeCap,
      ...(f.armFloor.trim() ? { floorPercent: f.armFloor } : {}),
      roundingStepPercent: f.armStep || '0',
      indexChanges: f.indexChanges.map((c) => ({ date: c.date, indexPercent: c.index })),
    };
  }
  const io = toInt(f.interestOnlyMonths || '0');
  if (io !== 0) out.interestOnlyMonths = io;
  if (f.amortizationYears.trim()) out.amortizationMonths = toInt(f.amortizationYears) * 12;
  if (f.deferrals.length)
    out.deferrals = f.deferrals.map((x) => ({
      startDate: x.startDate,
      months: toInt(x.months),
      interest: x.interest,
    }));
  if (f.steps.length)
    out.paymentSteps = f.steps.map((x) => ({
      fromPayment: toInt(x.fromPayment),
      amount: x.amount,
    }));
  if (f.negAm === 'on') {
    out.negativeAmortization = {
      startPayment: f.negAmStartPayment,
      paymentIncreaseCapPercent: f.negAmIncreaseCap,
      balanceCapPercent: f.negAmBalanceCap,
      recastEveryMonths: toInt(f.negAmRecastMonths),
    };
  }
  return out;
}

/** True when the loan uses any Phase 3 structure. */
export function structuresInUse(f: FormState): string[] {
  const out: string[] = [];
  if (f.rateMode === 'changes' && f.rateChanges.length) out.push('rate changes');
  if (f.rateMode === 'arm') out.push('adjustable rate');
  if (toInt(f.interestOnlyMonths || '0') > 0) out.push('interest-only period');
  if (f.amortizationYears.trim()) out.push('balloon');
  if (f.deferrals.length) out.push('deferment');
  if (f.steps.length) out.push('custom payments');
  if (f.negAm === 'on') out.push('negative amortization');
  if (f.accrualMethod === 'daily-simple') out.push('daily simple interest');
  return out;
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
    ...structureInput(f),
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
          recasts: f.recasts.map((x) => ({ date: x.date, amount: x.amount, fee: x.fee || '0' })),
          paymentDateChanges: f.paymentDates.map((x) => ({
            paymentNumber: toInt(x.paymentNumber),
            date: x.date,
          })),
        }
      : {}),
  };
}

/** True when the form has any extra payment or a faster payment schedule. */
export function hasPrepayments(f: FormState): boolean {
  return (
    f.recurring.length > 0 ||
    f.lumpSums.length > 0 ||
    f.strategy !== 'none' ||
    f.recasts.length > 0 ||
    f.paymentDates.length > 0
  );
}

const ENGINE_TO_FORM: Record<string, string> = {
  annualRatePercent: 'rate',
  statedAprPercent: 'statedApr',
  termMonths: 'termYears',
  amortizationMonths: 'amortizationYears',
  'arm.initialFixedMonths': 'armFixedMonths',
  'arm.adjustEveryMonths': 'armAdjustMonths',
  'arm.indexPercent': 'armIndex',
  'arm.marginPercent': 'armMargin',
  'arm.initialCapPercent': 'armInitialCap',
  'arm.periodicCapPercent': 'armPeriodicCap',
  'arm.lifetimeCapPercent': 'armLifetimeCap',
  'arm.floorPercent': 'armFloor',
  'arm.roundingStepPercent': 'armStep',
  'negativeAmortization.startPayment': 'negAmStartPayment',
  'negativeAmortization.paymentIncreaseCapPercent': 'negAmIncreaseCap',
  'negativeAmortization.balanceCapPercent': 'negAmBalanceCap',
  'negativeAmortization.recastEveryMonths': 'negAmRecastMonths',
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
  rateMode: 'rm',
  rateChangePayment: 'rp',
  armFixedMonths: 'af',
  armAdjustMonths: 'aa',
  armIndex: 'ai',
  armMargin: 'ag',
  armInitialCap: 'c1',
  armPeriodicCap: 'c2',
  armLifetimeCap: 'c3',
  armFloor: 'fl',
  armStep: 'as',
  compareFixedRate: 'cf',
  interestOnlyMonths: 'io',
  amortizationYears: 'ay',
  negAm: 'na',
  negAmStartPayment: 'ns',
  negAmIncreaseCap: 'ni',
  negAmBalanceCap: 'nb',
  negAmRecastMonths: 'nr',
  propertyTaxPercent: 'pt',
  insuranceAnnual: 'hi',
  pmiPercent: 'pm',
  hoaMonthly: 'hoa',
  targetDate: 'td',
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
/* Other lists: URL key, fields, maximum. */
const LISTS = {
  rateChanges: { key: 'rc', fields: ['date', 'rate'], max: 120 },
  indexChanges: { key: 'ic', fields: ['date', 'index'], max: 60 },
  deferrals: { key: 'df', fields: ['startDate', 'months', 'interest'], max: 10 },
  steps: { key: 'ps', fields: ['fromPayment', 'amount'], max: 60 },
  recasts: { key: 'rx', fields: ['date', 'amount', 'fee'], max: 10 },
  paymentDates: { key: 'pd', fields: ['paymentNumber', 'date'], max: 600 },
} as const;
type ListKey = keyof typeof LISTS;
const MAX_RECURRING = 10;
const MAX_LUMP_SUMS = 240;

function pack<T>(items: T[], fields: readonly (keyof T)[]): string {
  return items.map((x) => fields.map((k) => String(x[k]).replace(/[_*]/g, '')).join('*')).join('_');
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
  (Object.keys(LISTS) as ListKey[]).forEach((k) => {
    const items = f[k] as object[];
    if (items.length)
      params.set(
        LISTS[k].key,
        pack(items as Record<string, string>[], LISTS[k].fields as readonly string[]),
      );
  });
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
  (Object.keys(LISTS) as ListKey[]).forEach((k) => {
    const { key, fields, max } = LISTS[k];
    (form as unknown as Record<string, unknown>)[k] = unpack<Record<string, string>>(
      params.get(key) ?? '',
      fields as readonly string[],
      max,
    );
  });
  return form;
}
