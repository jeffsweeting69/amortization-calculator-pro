import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, addMonths, calculateLoan, d, FREQUENCIES, type Frequency } from '../src';

const frequencies = Object.keys(FREQUENCIES) as Frequency[];

/** Random but valid loans across every Phase 1 option. */
const loanArb = fc
  .record({
    amountCents: fc.integer({ min: 10_000, max: 500_000_000 }),
    downPct: fc.integer({ min: 0, max: 50 }),
    rateBps: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 3600 })),
    termMonths: fc.integer({ min: 1, max: 480 }),
    frequency: fc.constantFrom(...frequencies),
    accrualMethod: fc.constantFrom('standard', 'monthly-30-360', 'actual-days'),
    dayCount: fc.constantFrom('30/360', 'actual/365', 'actual/360', 'actual/actual'),
    interestRounding: fc.constantFrom('half-up', 'half-even', 'up', 'down'),
    paymentRounding: fc.constantFrom('nearest', 'up'),
    startOffset: fc.integer({ min: 0, max: 3650 }),
    firstGapDays: fc.integer({ min: 1, max: 60 }),
    graceMonths: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 12 })),
    balloonPct: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 80 })),
    financedFeeCents: fc.integer({ min: 0, max: 500_000 }),
    extraApplication: fc.constantFrom(
      'with-scheduled-payment',
      'principal-on-date',
      'held-until-next',
    ),
    recurring: fc.array(
      fc.record({
        cents: fc.integer({ min: 1, max: 500_000 }),
        frequency: fc.constantFrom(
          'per-payment',
          'weekly',
          'biweekly',
          'semimonthly',
          'monthly',
          'quarterly',
          'annual',
        ),
        startOffset: fc.integer({ min: -30, max: 2000 }),
        increaseKind: fc.constantFrom('none', 'amount', 'percent'),
        increase: fc.integer({ min: 0, max: 20 }),
      }),
      { maxLength: 2 },
    ),
    lumps: fc.array(
      fc.record({
        cents: fc.integer({ min: 1, max: 50_000_000 }),
        offset: fc.integer({ min: 0, max: 5000 }),
      }),
      {
        maxLength: 3,
      },
    ),
  })
  .map((x) => {
    const startDate = addDays('2020-01-01', x.startOffset);
    const amortStart = x.graceMonths ? addMonths(startDate, x.graceMonths) : startDate;
    const amount = d(x.amountCents).div(100);
    const principal = amount
      .times(100 - x.downPct)
      .div(100)
      .toDecimalPlaces(2);
    const monthBased = FREQUENCIES[x.frequency].months !== undefined;
    return {
      loanAmount: amount.toFixed(2),
      downPayment: amount.minus(principal).toFixed(2),
      annualRatePercent: d(x.rateBps).div(100).toFixed(2),
      termMonths: Math.max(x.termMonths, 12 / FREQUENCIES[x.frequency].periodsPerYear),
      frequency: x.frequency,
      accrualMethod:
        x.accrualMethod === 'monthly-30-360' && !monthBased ? 'standard' : x.accrualMethod,
      dayCount: x.dayCount,
      interestRounding: x.interestRounding,
      paymentRounding: x.paymentRounding,
      startDate,
      firstPaymentDate: addDays(amortStart, x.firstGapDays),
      gracePeriodMonths: x.graceMonths,
      balloonAmount: principal.times(x.balloonPct).div(100).toDecimalPlaces(2).toFixed(2),
      financedFees: d(x.financedFeeCents).div(100).toFixed(2),
      extraApplication: x.extraApplication,
      recurringExtras: x.recurring.map((r) => ({
        amount: d(r.cents).div(100).toFixed(2),
        frequency: r.frequency,
        startDate: addDays(startDate, Math.max(0, r.startOffset)),
        increaseKind: r.increaseKind,
        increaseValue: String(r.increase),
      })),
      oneTimeExtras: x.lumps.map((l) => ({
        date: addDays(startDate, l.offset),
        amount: d(l.cents).div(100).toFixed(2),
      })),
    };
  });

describe('financial invariants hold for generated loans', () => {
  it('every schedule passes every invariant', () => {
    fc.assert(
      fc.property(loanArb, (loan) => {
        const r = calculateLoan(loan);
        if (!r.ok)
          throw new Error(
            `generated loan rejected: ${JSON.stringify(r.errors)} ${JSON.stringify(loan)}`,
          );
        const failed = r.result.invariants.filter((c) => !c.passed);
        expect(failed, JSON.stringify({ loan, failed })).toEqual([]);
        expect(r.result.schedule.at(-1)?.endingBalance).toBe('0.00');
      }),
      { numRuns: Number(process.env.PROPERTY_RUNS ?? 400) },
    );
  });

  it('identical inputs give identical results and the input is never modified', () => {
    fc.assert(
      fc.property(loanArb, (loan) => {
        const frozen = Object.freeze({ ...loan });
        const before = JSON.stringify(frozen);
        const a = calculateLoan(frozen);
        const b = calculateLoan(frozen);
        expect(JSON.stringify(a)).toBe(JSON.stringify(b));
        expect(JSON.stringify(frozen)).toBe(before);
      }),
      { numRuns: 60 },
    );
  });

  it('total interest equals total payments minus principal repaid', () => {
    fc.assert(
      fc.property(loanArb, (loan) => {
        const r = calculateLoan(loan);
        if (!r.ok) return;
        const s = r.result.summary;
        expect(d(s.totalPayments).minus(s.openingBalance).eq(s.totalInterest)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });
});
