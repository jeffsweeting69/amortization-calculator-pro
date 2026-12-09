import {
  addDays,
  addMonths,
  calculateLoan,
  type CalculationOutcome,
  type LoanResult,
} from '@acp/engine';
import { toEngineInput, type FormState } from './form';

export type AdvancedVariant =
  'variable' | 'interest-only' | 'balloon' | 'recast' | 'negam' | 'daily' | 'custom';

export interface ScenarioColumn {
  label: string;
  /** Short explanation shown under the label. */
  note: string;
  outcome: CalculationOutcome;
  /** The scenario the user set up; others are for comparison. */
  isYours: boolean;
}

const run = (form: FormState) => calculateLoan(toEngineInput(form, true));

/**
 * The comparisons each advanced calculator shows: your loan against the plain alternative a
 * borrower would weigh it against. Every column is a full engine run with its own checks.
 */
export function compareScenarios(variant: AdvancedVariant, form: FormState): ScenarioColumn[] {
  const yours = { label: 'Your loan', note: 'As you set it up', outcome: run(form), isYours: true };
  switch (variant) {
    case 'variable': {
      const cols: ScenarioColumn[] = [
        {
          label: 'Rate never changes',
          note: `Fixed at the starting ${form.rate || '0'}%`,
          outcome: run({ ...form, rateMode: 'fixed' }),
          isYours: false,
        },
        { ...yours, label: form.rateMode === 'arm' ? 'Adjustable rate' : 'With your rate changes' },
      ];
      if (form.rateMode === 'arm')
        cols.push({
          label: 'Worst case',
          note: 'The rate rises as far as the caps allow',
          // An index far above any cap makes every adjustment hit its cap.
          outcome: run({ ...form, armIndex: '30', indexChanges: [] }),
          isYours: false,
        });
      if (form.compareFixedRate.trim())
        cols.push({
          label: `Fixed at ${form.compareFixedRate}%`,
          note: 'A fixed-rate loan you could take instead',
          outcome: run({ ...form, rateMode: 'fixed', rate: form.compareFixedRate }),
          isYours: false,
        });
      return cols;
    }
    case 'interest-only':
      return [
        {
          label: 'Repaid from the start',
          note: 'No interest-only period',
          outcome: run({ ...form, interestOnlyMonths: '0' }),
          isYours: false,
        },
        { ...yours, label: 'With interest-only period' },
      ];
    case 'balloon':
      return [
        {
          label: 'Fully repaid',
          note: `Same payment, paid for all ${form.amortizationYears || form.termYears} years`,
          outcome: run({
            ...form,
            termYears: form.amortizationYears || form.termYears,
            termExtraMonths: '0',
            amortizationYears: '',
            balloonAmount: '0',
          }),
          isYours: false,
        },
        { ...yours, label: 'Balloon loan' },
      ];
    case 'recast':
      return [
        {
          label: 'No lump sum',
          note: 'The loan as written',
          outcome: run({ ...form, recasts: [] }),
          isYours: false,
        },
        {
          label: 'Lump sum, no recast',
          note: 'Same payment; the loan ends sooner',
          outcome: run({
            ...form,
            recasts: [],
            lumpSums: [
              ...form.lumpSums,
              ...form.recasts.map((r) => ({ date: r.date, amount: r.amount })),
            ],
          }),
          isYours: false,
        },
        { ...yours, label: 'Lump sum and recast', note: 'Lower payment; same payoff date' },
      ];
    case 'negam':
      return [
        {
          label: 'Fully amortizing payment',
          note: 'Pays all interest every month',
          outcome: run({ ...form, negAm: 'off' }),
          isYours: false,
        },
        { ...yours, label: 'Low starting payment' },
      ];
    case 'daily':
      return [
        {
          label: 'Every payment on its due date',
          note: 'Daily simple interest',
          outcome: run({ ...form, paymentDates: [] }),
          isYours: false,
        },
        { ...yours, label: 'Your payment dates' },
      ];
    case 'custom':
      return [
        {
          label: 'No deferment or custom payments',
          note: 'Level payments, no pauses',
          outcome: run({ ...form, deferrals: [], steps: [] }),
          isYours: false,
        },
        yours,
      ];
  }
}

/** Highest scheduled payment before the final one, for payment-shock comparisons. */
export function highestPayment(result: LoanResult): string {
  let max = result.summary.paymentChanges[0]?.payment ?? result.summary.regularPayment;
  for (const c of result.summary.paymentChanges)
    if (Number(c.payment) > Number(max)) max = c.payment;
  return max;
}

/**
 * Starting example for each advanced calculator, used when the page opens with no loan in the
 * URL, so each page shows its structure working. `firstPaymentDate` is the example's first due date.
 */
export function variantPreset(
  variant: AdvancedVariant,
  firstPaymentDate: string,
): Partial<FormState> {
  const at = (months: number) => addMonths(firstPaymentDate, months);
  switch (variant) {
    case 'variable':
      return { rateMode: 'arm', rate: '5.75', compareFixedRate: '6.5' };
    case 'interest-only':
      return { interestOnlyMonths: '120' };
    case 'balloon':
      return { termYears: '7', amortizationYears: '30', balloonAmount: '0' };
    case 'recast':
      return { recasts: [{ date: at(24), amount: '50000', fee: '250' }] };
    case 'negam':
      return { negAm: 'on', negAmStartPayment: '1150', rate: '5.5' };
    case 'daily':
      return {
        loanType: 'auto',
        loanAmount: '35000',
        downPayment: '5000',
        rate: '7.5',
        termYears: '5',
        accrualMethod: 'daily-simple',
        dayCount: 'actual/365',
        paymentDates: [{ paymentNumber: '3', date: addDays(at(2), 10) }],
      };
    case 'custom':
      return { deferrals: [{ startDate: at(12), months: '6', interest: 'capitalize' }] };
  }
}
