import { z } from 'zod';
import { addMonths } from './dates';
import { d, money, roundMoney, ZERO, type Decimal } from './money';
import { amountField, isoDateField, percentField, zodErrors, type FieldError } from './validation';

export const debtSchema = z.object({
  name: z.string().max(60).default(''),
  balance: amountField('Balance').refine((v) => d(v).gt(0), 'Balance must be greater than zero'),
  ratePercent: percentField('Interest rate'),
  minimumPayment: amountField('Minimum payment').refine(
    (v) => d(v).gt(0),
    'Minimum payment must be greater than zero',
  ),
});

export const debtPlanSchema = z.object({
  debts: z.array(debtSchema).min(1, 'Add at least one debt').max(20, 'Up to 20 debts'),
  /** Total paid toward all debts each month. At least the sum of the minimums. */
  monthlyBudget: amountField('Monthly budget'),
  firstPaymentDate: isoDateField('First payment date'),
});

export type DebtPlanInputRaw = z.input<typeof debtPlanSchema>;
export type DebtStrategy = 'avalanche' | 'snowball' | 'minimums';

export interface DebtOutcome {
  name: string;
  payoffMonth: number;
  payoffDate: string;
  interest: string;
  paid: string;
}

export interface DebtPlan {
  strategy: DebtStrategy;
  /** Order extra money goes to debts (indexes into the input list). */
  order: number[];
  months: number;
  payoffDate: string;
  totalInterest: string;
  totalPaid: string;
  debts: DebtOutcome[];
  /** Balance of every debt after each month; index 0 is the start. */
  balances: string[][];
}

export interface DebtComparison {
  plans: Record<DebtStrategy, DebtPlan | null>;
  /** Why a plan could not be made (for example, minimums that never repay a debt). */
  notes: string[];
}

type Debt = z.output<typeof debtSchema>;

/** Avalanche: highest rate first (ties: smaller balance). Snowball: smallest balance first (ties: higher rate). */
export function payoffOrder(debts: Debt[], strategy: DebtStrategy): number[] {
  const idx = debts.map((_, i) => i);
  const rate = (i: number) => d(debts[i]!.ratePercent);
  const bal = (i: number) => d(debts[i]!.balance);
  if (strategy === 'avalanche')
    return idx.sort((a, b) => rate(b).cmp(rate(a)) || bal(a).cmp(bal(b)) || a - b);
  if (strategy === 'snowball')
    return idx.sort((a, b) => bal(a).cmp(bal(b)) || rate(b).cmp(rate(a)) || a - b);
  return idx;
}

/**
 * Month-by-month payoff. Each month every debt accrues interest of balance x rate / 12 (rounded half
 * up to the cent) and gets its minimum (or what is left of it). The rest of the budget, including
 * minimums freed by debts already paid off, goes to debts in the strategy's order. With "minimums",
 * only the minimums are paid and the extra is not used.
 */
export function simulateDebts(
  debts: Debt[],
  budget: Decimal,
  first: string,
  strategy: DebtStrategy,
): DebtPlan | null {
  const order = payoffOrder(debts, strategy);
  const bal = debts.map((x) => d(x.balance));
  const interest = debts.map(() => ZERO);
  const paid = debts.map(() => ZERO);
  const payoff = debts.map(() => 0);
  const balances: string[][] = [bal.map(money)];
  const minSum = debts.reduce((acc, x) => acc.plus(x.minimumPayment), ZERO);
  const pool = strategy === 'minimums' ? minSum : budget;
  let month = 0;
  while (bal.some((b) => b.gt(0))) {
    month++;
    if (month > 600) return null;
    for (let i = 0; i < debts.length; i++) {
      if (bal[i]!.lte(0)) continue;
      const int = roundMoney(bal[i]!.times(debts[i]!.ratePercent).div(1200));
      bal[i] = bal[i]!.plus(int);
      interest[i] = interest[i]!.plus(int);
    }
    let left = pool;
    const pay = (i: number, amount: Decimal) => {
      const p = Decimal_min(amount, bal[i]!, left);
      if (p.lte(0)) return;
      bal[i] = bal[i]!.minus(p);
      paid[i] = paid[i]!.plus(p);
      left = left.minus(p);
      if (bal[i]!.isZero()) payoff[i] = month;
    };
    for (let i = 0; i < debts.length; i++) if (bal[i]!.gt(0)) pay(i, d(debts[i]!.minimumPayment));
    if (strategy !== 'minimums')
      for (const i of order) if (bal[i]!.gt(0) && left.gt(0)) pay(i, left);
    balances.push(bal.map(money));
  }
  const totalInterest = interest.reduce((a, b) => a.plus(b), ZERO);
  const totalPaid = paid.reduce((a, b) => a.plus(b), ZERO);
  return {
    strategy,
    order,
    months: month,
    payoffDate: addMonths(first, month - 1),
    totalInterest: money(totalInterest),
    totalPaid: money(totalPaid),
    debts: debts.map((x, i) => ({
      name: x.name || `Debt ${i + 1}`,
      payoffMonth: payoff[i]!,
      payoffDate: addMonths(first, payoff[i]! - 1),
      interest: money(interest[i]!),
      paid: money(paid[i]!),
    })),
    balances,
  };
}

function Decimal_min(...v: Decimal[]): Decimal {
  return v.reduce((a, b) => (b.lt(a) ? b : a));
}

/** Avalanche, snowball and minimum-payments-only plans for the same debts and budget. */
export function planDebtPayoff(
  raw: unknown,
): { ok: true; comparison: DebtComparison } | { ok: false; errors: FieldError[] } {
  const parsed = debtPlanSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) };
  const { debts, monthlyBudget, firstPaymentDate } = parsed.data;
  const minSum = debts.reduce((acc, x) => acc.plus(x.minimumPayment), ZERO);
  const budget = d(monthlyBudget);
  if (budget.lt(minSum))
    return {
      ok: false,
      errors: [
        {
          field: 'monthlyBudget',
          message: `Budget must be at least the minimum payments, ${money(minSum)}`,
        },
      ],
    };
  const notes: string[] = [];
  debts.forEach((x, i) => {
    const firstInterest = roundMoney(d(x.balance).times(x.ratePercent).div(1200));
    if (d(x.minimumPayment).lte(firstInterest))
      notes.push(
        `${x.name || `Debt ${i + 1}`}: the minimum payment does not cover the interest (${money(firstInterest)} a month), so paying only the minimum never repays it.`,
      );
  });
  const plans = {
    avalanche: simulateDebts(debts, budget, firstPaymentDate, 'avalanche'),
    snowball: simulateDebts(debts, budget, firstPaymentDate, 'snowball'),
    minimums: simulateDebts(debts, budget, firstPaymentDate, 'minimums'),
  };
  if (!plans.avalanche)
    return {
      ok: false,
      errors: [
        {
          field: 'monthlyBudget',
          message: 'At this budget the debts are not repaid within 50 years',
        },
      ],
    };
  notes.push(
    'Minimum payments are held level. Card minimums usually fall as the balance falls, which makes minimum-only payoff even slower.',
  );
  return { ok: true, comparison: { plans, notes } };
}
