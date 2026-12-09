import { CENT, ONE, ZERO, sum, type Decimal } from './money';
import type { RawSchedule } from './schedule';
import type { InvariantCheck } from './types';
import type { LoanInput } from './validation';

/**
 * The financial invariants every schedule must satisfy before it is shown (spec section 21).
 * A failure is an engine defect, never a user error.
 */
export function checkInvariants(schedule: RawSchedule, input: LoanInput): InvariantCheck[] {
  const { rows, regularPayment } = schedule;
  const checks: InvariantCheck[] = [];
  const add = (id: string, description: string, failures: string[]) =>
    checks.push({
      id,
      description,
      passed: failures.length === 0,
      ...(failures.length ? { detail: failures.slice(0, 5).join('; ') } : {}),
    });

  const centExact = (v: Decimal) => v.toDecimalPlaces(2).eq(v);

  add(
    'payment-reconciles',
    'Interest, principal and fees add up to each total payment',
    rows
      .filter(
        (r) =>
          !r.interest.plus(r.principal).plus(r.fees).eq(r.totalPayment) ||
          !r.scheduledPayment.plus(r.additionalPayment).plus(r.fees).eq(r.totalPayment),
      )
      .map((r) => `payment ${r.number}`),
  );

  add(
    'balance-reconciles',
    'Each beginning balance minus principal equals the ending balance, which carries to the next row',
    rows.flatMap((r, i) => {
      const out: string[] = [];
      if (!r.beginningBalance.minus(r.principal).eq(r.endingBalance))
        out.push(`payment ${r.number}`);
      const next = rows[i + 1];
      if (next && !next.beginningBalance.eq(r.endingBalance))
        out.push(`carry ${r.number}->${next.number}`);
      return out;
    }),
  );

  {
    const failures: string[] = [];
    let interest = ZERO;
    let principal = ZERO;
    for (const r of rows) {
      interest = interest.plus(r.interest);
      principal = principal.plus(r.principal);
      if (!interest.eq(r.cumulativeInterest)) failures.push(`interest at ${r.number}`);
      if (!principal.eq(r.cumulativePrincipal)) failures.push(`principal at ${r.number}`);
    }
    add('cumulative-totals', 'Cumulative interest and principal equal the running sums', failures);
  }

  const last = rows.at(-1);
  add(
    'ends-at-zero',
    'The loan ends with a zero balance',
    last && last.endingBalance.eq(0) && last.isFinal && last.unpaidInterest.eq(0)
      ? []
      : [`ending balance ${last?.endingBalance.toFixed(2) ?? 'none'}`],
  );

  add(
    'principal-repaid',
    'Total principal repaid equals the amount owed (opening balance plus capitalized interest)',
    sum(rows.map((r) => r.principal)).eq(schedule.openingBalance.plus(schedule.capitalizedInterest))
      ? []
      : ['principal total mismatch'],
  );

  add(
    'extra-within-balance',
    'No additional principal exceeds the balance it is applied to',
    rows
      .filter((r) => r.additionalPayment.gt(r.beginningBalance.plus(r.interest)))
      .map((r) => `payment ${r.number}`),
  );

  add(
    'final-payment',
    'The final payment equals the remaining balance plus its interest',
    last &&
      last.totalPayment.eq(last.beginningBalance.plus(last.interest).plus(last.fees)) &&
      last.endingBalance.eq(0)
      ? []
      : ['final payment mismatch'],
  );

  add(
    'regular-payments',
    schedule.advanced
      ? 'Interest-only payments equal the interest due, and the payment changes only at a recorded event (rate change, recast, end of an interest-only period or deferment...)'
      : 'Every scheduled payment before the last equals the regular payment',
    (() => {
      const scheduled = rows.filter((r) => r.kind === 'scheduled' && !r.isFinal);
      if (!schedule.advanced)
        return scheduled
          .filter((r) => !r.scheduledPayment.eq(regularPayment))
          .map((r) => `payment ${r.number}`);
      const failures: string[] = [];
      let previous: Decimal | null = null;
      for (const r of scheduled) {
        if (r.events.includes('interest-only')) {
          if (!r.scheduledPayment.eq(r.interest) || r.unpaidInterest.gt(0))
            failures.push(`payment ${r.number}`);
          continue;
        }
        const explained = r.events.some((e) => e !== 'interest-only');
        if (previous !== null && !r.scheduledPayment.eq(previous) && !explained)
          failures.push(`payment ${r.number}`);
        previous = r.scheduledPayment;
      }
      return failures;
    })(),
  );

  add(
    'unpaid-interest',
    'Unpaid interest is never negative, is only carried with daily simple interest, and is paid off at the end',
    rows
      .filter(
        (r) =>
          r.unpaidInterest.lt(0) ||
          (input.accrualMethod !== 'daily-simple' && !r.unpaidInterest.eq(0)) ||
          (r.isFinal && !r.unpaidInterest.eq(0)),
      )
      .map((r) => `payment ${r.number}`),
  );

  add(
    'rate-caps',
    'Every rate adjustment stays within its caps and floor, and each row uses the rate in effect',
    (() => {
      const failures = schedule.armAdjustments
        .filter((a) => a.ratePercent.lt(a.lowPercent) || a.ratePercent.gt(a.highPercent))
        .map((a) => `adjustment at payment ${a.paymentNumber}`);
      for (const a of schedule.armAdjustments) {
        const next = rows.find((r) => r.paymentNumber === a.paymentNumber + 1);
        if (next && !next.ratePercent.eq(a.ratePercent))
          failures.push(`rate at payment ${a.paymentNumber + 1}`);
      }
      return failures;
    })(),
  );

  add(
    'no-overpayment',
    'No payment takes the balance below zero',
    rows.filter((r) => r.endingBalance.lt(0)).map((r) => `payment ${r.number}`),
  );

  add(
    'cent-precision',
    'Every posted amount is a whole number of cents',
    rows
      .filter((r) => ![r.interest, r.principal, r.totalPayment, r.endingBalance].every(centExact))
      .map((r) => `payment ${r.number}`),
  );

  add(
    'final-adjustment-bounded',
    'The final payment differs from the regular payment only by accumulated cent rounding',
    (() => {
      // Applies to level-payment loans that run their full term without a balloon. Each
      // period can add at most two cents of rounding (one from the payment, one from the
      // interest), which then grows with interest to the end of the loan.
      if (
        !last ||
        schedule.advanced ||
        rows.length < 2 ||
        last.includesBalloon ||
        schedule.extrasApplied ||
        rows.length < schedule.dates.length
      )
        return [];
      let bound = ZERO;
      for (const f of schedule.periodFractions) {
        bound = bound
          .times(ONE.plus(schedule.annualRate.times(f.num).div(f.den)))
          .plus(CENT.times(2));
      }
      const diff = last.totalPayment.minus(regularPayment).abs();
      return diff.lte(bound)
        ? []
        : [`difference ${diff.toFixed(2)} exceeds bound ${bound.toFixed(2)}`];
    })(),
  );

  return checks;
}
