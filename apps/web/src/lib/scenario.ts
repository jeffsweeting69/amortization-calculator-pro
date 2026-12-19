import {
  calculateLoan,
  compareResults,
  d,
  money,
  roundMoney,
  type CalculationOutcome,
  type LoanComparison,
  type LoanResult,
} from '@acp/engine';
import { hasPrepayments, toEngineInput, withFirstPaymentKept, type FormState } from './form';

export interface Scenario {
  /** The loan as the user set it up, with any extra payments and payment strategy. */
  outcome: CalculationOutcome;
  /** The same loan as written: no extra payments, the required payment, its own frequency. */
  original: LoanResult | null;
  /** Original against the changed loan, when there is a change to compare. */
  comparison: LoanComparison | null;
  /** Payment used by an accelerated strategy, when one applies. */
  acceleratedPayment: string | null;
  /** Why a chosen strategy was not applied, if it was not. */
  strategyNote: string | null;
}

const STRATEGY: Record<
  Exclude<FormState['strategy'], 'none'>,
  { frequency: 'biweekly' | 'weekly'; divisor: number }
> = {
  'accelerated-biweekly': { frequency: 'biweekly', divisor: 2 },
  'accelerated-weekly': { frequency: 'weekly', divisor: 4 },
};

/**
 * Works out the loan and, when there are extra payments or an accelerated schedule, the loan
 * without them. Accelerated biweekly pays half the monthly payment every two weeks (26 half
 * payments a year, about one extra monthly payment); accelerated weekly pays a quarter every week.
 */
export function computeScenario(form: FormState, withPrepayments = true): Scenario {
  const base: Scenario = {
    outcome: calculateLoan(toEngineInput(form, withPrepayments)),
    original: null,
    comparison: null,
    acceleratedPayment: null,
    strategyNote: null,
  };
  if (!withPrepayments || !hasPrepayments(form)) return base;

  const originalOutcome = calculateLoan(toEngineInput(form, false));
  if (!originalOutcome.ok || !originalOutcome.result.valid) return base;
  const original = originalOutcome.result;

  let outcome = base.outcome;
  let acceleratedPayment: string | null = null;
  let strategyNote: string | null = null;
  if (form.strategy !== 'none') {
    if (form.frequency !== 'monthly') {
      strategyNote =
        'Accelerated payments start from a monthly loan. Set the payment frequency to monthly to use them.';
    } else {
      const s = STRATEGY[form.strategy];
      acceleratedPayment = money(
        roundMoney(d(original.summary.regularPayment).div(s.divisor), 'up'),
      );
      outcome = calculateLoan({
        ...toEngineInput(form, true),
        frequency: s.frequency,
        firstPaymentDate:
          withFirstPaymentKept(form, { frequency: s.frequency }).firstPaymentDate ??
          form.firstPaymentDate,
        paymentOverride: acceleratedPayment,
      });
    }
  }

  const comparison =
    outcome.ok && outcome.result.valid ? compareResults(original, outcome.result) : null;
  return { outcome, original, comparison, acceleratedPayment, strategyNote };
}
