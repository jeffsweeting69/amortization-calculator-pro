import { z } from 'zod';
import { calculateLoan, balanceOnDate } from './calculate';
import { compareIso } from './dates';
import { d, money, roundMoney, ZERO, type Decimal } from './money';
import { accrualFraction } from './schedule';
import type { LoanResult } from './types';
import { amountField, isoDateField, zodErrors, type FieldError } from './validation';

/**
 * Actual payment tracker (spec section 15).
 *
 * Two balances are kept apart on purpose:
 * - the ESTIMATED balance is modeled: the opening balance less the principal of each payment
 *   entered (the split is the user's, or estimated from the loan's interest method);
 * - a CONFIRMED balance is one the user copied from a lender statement. It is shown as entered
 *   and compared with the estimate, but never used to calculate it.
 */

const blank = (v: unknown) => (v == null || String(v).trim() === '' ? undefined : v);
const optionalAmount = (label: string) => z.preprocess(blank, amountField(label).optional());

export const actualPaymentSchema = z.object({
  date: isoDateField('Payment date'),
  /** Everything paid on this date: scheduled payment, fees and any extra principal. */
  amount: amountField('Payment amount'),
  principal: optionalAmount('Principal portion'),
  interest: optionalAmount('Interest portion'),
  fees: optionalAmount('Fees'),
  extraPrincipal: optionalAmount('Additional principal'),
  notes: z.string().max(500, 'Notes can be up to 500 characters').default(''),
  /** Balance after this payment as shown by the lender (statement or online account). */
  confirmedBalance: optionalAmount('Lender-confirmed balance'),
});

export const trackerInputSchema = z.object({
  /** The loan as written; any input calculateLoan accepts. */
  loan: z.unknown(),
  payments: z.array(actualPaymentSchema).max(1200, 'Up to 1,200 payments'),
  /** Today, so the tracker can say how many payments were due by now. */
  asOf: isoDateField('As-of date'),
});

export type ActualPaymentRaw = z.input<typeof actualPaymentSchema>;
export type TrackerInputRaw = z.input<typeof trackerInputSchema>;

export interface TrackedRow {
  index: number;
  date: string;
  amount: string;
  interest: string;
  principal: string;
  fees: string;
  extraPrincipal: string;
  /** 'entered' when the user gave the interest and principal split; otherwise estimated. */
  split: 'entered' | 'estimated';
  /** Modeled balance after this payment. */
  estimatedBalance: string;
  /** Balance after this payment in the original projected schedule. */
  projectedBalance: string;
  /** estimatedBalance - projectedBalance: negative means ahead of schedule. */
  differenceFromProjected: string;
  confirmedBalance: string | null;
  /** confirmedBalance - estimatedBalance, when a confirmed balance was entered. */
  confirmedMinusEstimated: string | null;
  notes: string;
  warnings: string[];
}

export interface TrackerSummary {
  paymentsCompleted: number;
  /** Payments the projected schedule had due on or before the as-of date. */
  paymentsDueByAsOf: number;
  /** Estimated payments left at the regular payment, from the estimated balance. */
  paymentsRemaining: number;
  estimatedPayoffDate: string | null;
  actualPrincipalReduction: string;
  actualInterestPaid: string;
  /** Interest from rows whose split was estimated (part of actualInterestPaid). */
  estimatedInterestPortion: string;
  actualFeesPaid: string;
  totalPaid: string;
  estimatedBalance: string;
  projectedBalance: string;
  differenceFromProjected: string;
  projectedInterestToDate: string;
  latestConfirmed: { date: string; balance: string; estimatedThen: string } | null;
  asOf: string;
  lastPaymentDate: string | null;
}

export interface TrackerAnalysis {
  projected: LoanResult;
  rows: TrackedRow[];
  summary: TrackerSummary;
  notes: string[];
}

export type TrackerOutcome =
  { ok: true; analysis: TrackerAnalysis } | { ok: false; errors: FieldError[] };

/** Rate in effect on a date, read from the projected schedule (covers rate changes and ARMs). */
function rateOn(projected: LoanResult, date: string): Decimal {
  const row =
    projected.schedule.find((r) => compareIso(r.date, date) >= 0) ?? projected.schedule.at(-1);
  return d(row?.ratePercent ?? projected.summary.noteRatePercent).div(100);
}

export function trackPayments(raw: TrackerInputRaw): TrackerOutcome {
  const parsed = trackerInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) };
  const calc = calculateLoan(parsed.data.loan);
  if (!calc.ok)
    return { ok: false, errors: calc.errors.map((e) => ({ ...e, field: `loan.${e.field}` })) };
  const projected = calc.result;
  const input = projected.input;
  const { asOf } = parsed.data;

  const payments = parsed.data.payments
    .map((p, i) => ({ ...p, index: i }))
    .sort((a, b) => compareIso(a.date, b.date) || a.index - b.index);

  const errors: FieldError[] = [];
  for (const p of payments) {
    if (compareIso(p.date, input.startDate) < 0)
      errors.push({
        field: `payments.${p.index}.date`,
        message: 'Payment date is before the loan start date',
      });
  }
  if (errors.length) return { ok: false, errors };

  const opening = d(projected.schedule[0]?.beginningBalance ?? '0');
  let balance = opening;
  let prevDate = input.startDate;
  let interestSum = ZERO;
  let estimatedInterest = ZERO;
  let principalSum = ZERO;
  let feesSum = ZERO;
  let paidSum = ZERO;
  let latestConfirmed: TrackerSummary['latestConfirmed'] = null;
  const rows: TrackedRow[] = [];

  for (const p of payments) {
    const warnings: string[] = [];
    const amount = d(p.amount);
    const fees = d(p.fees ?? '0');
    const extra = d(p.extraPrincipal ?? '0');
    let interest: Decimal;
    let split: TrackedRow['split'] = 'entered';
    if (p.interest !== undefined) {
      interest = d(p.interest);
    } else {
      split = 'estimated';
      const f = accrualFraction(input, prevDate, p.date);
      interest = roundMoney(
        balance.times(rateOn(projected, p.date)).times(f.num).div(f.den),
        input.interestRounding,
      );
      estimatedInterest = estimatedInterest.plus(interest);
    }
    let principal: Decimal;
    if (p.principal !== undefined) {
      principal = d(p.principal).plus(extra);
      const sum = d(p.principal).plus(interest).plus(fees).plus(extra);
      if (!sum.eq(amount))
        warnings.push(
          `Principal, interest, fees and additional principal add up to ${money(sum)}, not the ${money(amount)} paid`,
        );
    } else {
      // Interest and fees come first; the rest (including any extra) reduces principal.
      principal = amount.minus(interest).minus(fees);
      if (principal.lt(extra))
        warnings.push('The payment does not cover the interest, fees and additional principal');
    }
    if (principal.gt(balance)) {
      warnings.push(`Principal is more than the ${money(balance)} estimated balance; capped there`);
      principal = balance;
    }
    if (principal.lt(0)) warnings.push('The payment did not cover the interest; the balance grew');
    balance = balance.minus(principal);
    interestSum = interestSum.plus(interest);
    principalSum = principalSum.plus(principal);
    feesSum = feesSum.plus(fees);
    paidSum = paidSum.plus(amount);
    prevDate = p.date;

    const projectedBalance = d(balanceOnDate(projected, p.date));
    const confirmed = p.confirmedBalance !== undefined ? d(p.confirmedBalance) : null;
    if (confirmed)
      latestConfirmed = { date: p.date, balance: money(confirmed), estimatedThen: money(balance) };
    rows.push({
      index: p.index,
      date: p.date,
      amount: money(amount),
      interest: money(interest),
      principal: money(principal.minus(extra)),
      fees: money(fees),
      extraPrincipal: money(extra),
      split,
      estimatedBalance: money(balance),
      projectedBalance: money(projectedBalance),
      differenceFromProjected: money(balance.minus(projectedBalance)),
      confirmedBalance: confirmed ? money(confirmed) : null,
      confirmedMinusEstimated: confirmed ? money(confirmed.minus(balance)) : null,
      notes: p.notes,
      warnings,
    });
  }

  const lastDate = rows.at(-1)?.date ?? null;
  const refDate = lastDate ?? input.startDate;
  const projectedBalance = d(balanceOnDate(projected, refDate));
  const projectedInterestToDate = projected.schedule
    .filter((r) => compareIso(r.date, refDate) <= 0)
    .reduce((acc, r) => acc.plus(r.interest), ZERO);

  // Payments left: run the remaining balance forward at the regular payment on the projected
  // schedule's future due dates, at each date's projected rate.
  const future = projected.schedule.filter(
    (r) => r.kind === 'scheduled' && compareIso(r.date, refDate) > 0,
  );
  const regular = d(projected.summary.regularPayment);
  let remaining = 0;
  let payoff: string | null = null;
  let b = balance;
  let from = refDate;
  const notes: string[] = [];
  if (b.lte(0)) {
    payoff = lastDate;
  } else {
    future.forEach((r, k) => {
      if (payoff) return;
      const f = accrualFraction(input, from, r.date);
      const i = roundMoney(
        b.times(rateOn(projected, r.date)).times(f.num).div(f.den),
        input.interestRounding,
      );
      remaining++;
      from = r.date;
      const owed = b.plus(i);
      if (owed.lte(regular) || k === future.length - 1) {
        // Like the schedule itself, the last due payment clears what is left.
        if (owed.minus(regular).gt(1))
          notes.push(
            `At the regular payment, the last payment on ${r.date} would be about ${money(owed)}.`,
          );
        b = ZERO;
        payoff = r.date;
        return;
      }
      b = owed.minus(regular);
    });
    if (!future.length)
      notes.push(
        `The loan's scheduled term has ended with about ${money(b)} still estimated as owed.`,
      );
  }

  notes.push(
    'Estimated balances are modeled from the payments you entered. Lender-confirmed balances are shown as you entered them and are never used to calculate the estimate.',
  );
  if (rows.some((r) => r.split === 'estimated'))
    notes.push(
      'Where you did not enter the interest and principal split, it is estimated with the loan’s interest method.',
    );

  const paymentsDueByAsOf = projected.schedule.filter(
    (r) => r.kind === 'scheduled' && compareIso(r.date, asOf) <= 0,
  ).length;

  return {
    ok: true,
    analysis: {
      projected,
      rows,
      notes,
      summary: {
        paymentsCompleted: rows.length,
        paymentsDueByAsOf,
        paymentsRemaining: remaining,
        estimatedPayoffDate: payoff,
        actualPrincipalReduction: money(principalSum),
        actualInterestPaid: money(interestSum),
        estimatedInterestPortion: money(estimatedInterest),
        actualFeesPaid: money(feesSum),
        totalPaid: money(paidSum),
        estimatedBalance: money(balance),
        projectedBalance: money(projectedBalance),
        differenceFromProjected: money(balance.minus(projectedBalance)),
        projectedInterestToDate: money(projectedInterestToDate),
        latestConfirmed,
        asOf,
        lastPaymentDate: lastDate,
      },
    },
  };
}
