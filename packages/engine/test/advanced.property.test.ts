import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, addMonths, calculateLoan, d } from '../src';

/**
 * Random loans using the Phase 3 structures, alone and combined: variable rates, ARMs,
 * interest-only periods, balloon amortization, deferments, negative amortization, payment
 * steps, recasts and daily simple interest with moved payment dates.
 */
const advancedArb = fc
  .record({
    amountCents: fc.integer({ min: 100_000, max: 300_000_000 }),
    rateBps: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 2400 })),
    termMonths: fc.integer({ min: 12, max: 480 }),
    frequency: fc.constantFrom(
      'monthly',
      'monthly',
      'biweekly',
      'weekly',
      'quarterly',
      'semimonthly',
    ),
    method: fc.constantFrom('standard', 'monthly-30-360', 'actual-days', 'daily-simple'),
    dayCount: fc.constantFrom('actual/365', 'actual/360', 'actual/actual'),
    startOffset: fc.integer({ min: 0, max: 3650 }),
    firstGap: fc.integer({ min: 10, max: 45 }),
    rateChanges: fc.array(
      fc.record({
        month: fc.integer({ min: 1, max: 480 }),
        day: fc.integer({ min: 0, max: 27 }),
        bps: fc.integer({ min: 0, max: 2400 }),
      }),
      { maxLength: 4 },
    ),
    keepPayment: fc.boolean(),
    arm: fc.option(
      fc.record({
        fixed: fc.integer({ min: 1, max: 120 }),
        every: fc.constantFrom(1, 6, 12),
        index: fc.integer({ min: 0, max: 900 }),
        margin: fc.integer({ min: 100, max: 400 }),
        caps: fc.tuple(
          fc.integer({ min: 0, max: 500 }),
          fc.integer({ min: 0, max: 200 }),
          fc.integer({ min: 0, max: 800 }),
        ),
        step: fc.constantFrom('0', '0.125', '0.25'),
        indexMoves: fc.array(
          fc.record({
            month: fc.integer({ min: 1, max: 360 }),
            bps: fc.integer({ min: 0, max: 1200 }),
          }),
          { maxLength: 3 },
        ),
      }),
      { nil: undefined },
    ),
    ioFraction: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 90 })),
    amortExtraMonths: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 240 })),
    deferrals: fc.array(
      fc.record({
        month: fc.integer({ min: 1, max: 400 }),
        months: fc.integer({ min: 1, max: 24 }),
        waive: fc.boolean(),
      }),
      { maxLength: 2 },
    ),
    negAm: fc.option(
      fc.record({
        pct: fc.integer({ min: 40, max: 110 }),
        cap: fc.integer({ min: 100, max: 160 }),
        recast: fc.constantFrom(12, 36, 60, 120),
        inc: fc.integer({ min: 0, max: 15 }),
      }),
      { nil: undefined },
    ),
    steps: fc.array(
      fc.record({ at: fc.integer({ min: 1, max: 480 }), pct: fc.integer({ min: 30, max: 200 }) }),
      { maxLength: 3 },
    ),
    recasts: fc.array(
      fc.record({
        month: fc.integer({ min: 1, max: 400 }),
        pct: fc.integer({ min: 1, max: 60 }),
        fee: fc.integer({ min: 0, max: 100000 }),
      }),
      { maxLength: 2 },
    ),
    moves: fc.array(
      fc.record({ k: fc.integer({ min: 1, max: 480 }), shift: fc.integer({ min: -10, max: 10 }) }),
      { maxLength: 4 },
    ),
    extraCents: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 100_000 })),
  })
  .map((x) => {
    const startDate = addDays('2020-01-01', x.startOffset);
    const firstPaymentDate = addDays(startDate, x.firstGap);
    const amount = d(x.amountCents).div(100);
    const rate = d(x.rateBps).div(100);
    const monthly = x.frequency === 'monthly';
    const monthBased = monthly || x.frequency === 'quarterly';
    const method = x.method === 'monthly-30-360' && !monthBased ? 'standard' : x.method;
    const daily = method === 'daily-simple';
    const term = Math.max(x.termMonths, 12);
    const at = (month: number, day = 0) =>
      addDays(addMonths(startDate, Math.min(month, term - 1)), day);
    const level = amount.times(rate.div(1200).plus(1 / term)); // rough monthly payment, for scaling
    const loan: Record<string, unknown> = {
      loanAmount: amount.toFixed(2),
      annualRatePercent: rate.toFixed(2),
      termMonths: term,
      frequency: x.frequency,
      accrualMethod: method,
      dayCount: x.dayCount,
      startDate,
      firstPaymentDate,
    };
    const useArm = monthly && x.arm && x.arm.fixed < term && !x.negAm;
    const useNegAm = monthly && x.negAm && !daily;
    const useSteps = !useNegAm && x.steps.length > 0;
    if (useArm && x.arm) {
      loan.arm = {
        initialFixedMonths: x.arm.fixed,
        adjustEveryMonths: x.arm.every,
        indexPercent: d(x.arm.index).div(100).toFixed(2),
        marginPercent: d(x.arm.margin).div(100).toFixed(2),
        initialCapPercent: d(x.arm.caps[0]).div(100).toFixed(2),
        periodicCapPercent: d(x.arm.caps[1]).div(100).toFixed(2),
        lifetimeCapPercent: d(x.arm.caps[2]).div(100).toFixed(2),
        roundingStepPercent: x.arm.step,
        indexChanges: x.arm.indexMoves.map((m) => ({
          date: at(m.month, 1),
          indexPercent: d(m.bps).div(100).toFixed(2),
        })),
      };
    } else {
      loan.rateChanges = x.rateChanges.map((c) => ({
        date: at(c.month, c.day + 1),
        ratePercent: d(c.bps).div(100).toFixed(2),
      }));
      loan.rateChangePayment = x.keepPayment ? 'keep' : 'recalculate';
    }
    if (!useNegAm && !useSteps && x.ioFraction)
      loan.interestOnlyMonths = Math.max(1, Math.floor((term * x.ioFraction) / 100));
    if (x.amortExtraMonths) loan.amortizationMonths = Math.min(600, term + x.amortExtraMonths);
    if (!useNegAm && !(daily && x.moves.length)) {
      loan.deferrals = x.deferrals
        .filter((f) => f.month < term - 2)
        .map((f) => ({
          startDate: at(f.month, 2),
          months: f.months,
          interest: f.waive ? 'waive' : 'capitalize',
        }));
    }
    if (useNegAm && x.negAm) {
      loan.negativeAmortization = {
        startPayment: level.times(x.negAm.pct).div(100).toDecimalPlaces(2).toFixed(2),
        balanceCapPercent: String(x.negAm.cap),
        recastEveryMonths: x.negAm.recast,
        paymentIncreaseCapPercent: String(x.negAm.inc),
      };
    }
    if (useSteps) {
      const seen = new Set<number>();
      loan.paymentSteps = x.steps
        .map((s) => ({
          fromPayment: Math.min(s.at, 12),
          amount: level.times(s.pct).div(100).toDecimalPlaces(2).toFixed(2),
        }))
        .filter((s) => (seen.has(s.fromPayment) ? false : (seen.add(s.fromPayment), true)))
        .sort((a, b) => a.fromPayment - b.fromPayment);
      delete loan.interestOnlyMonths;
    }
    if (!useNegAm && !useSteps) {
      loan.recasts = x.recasts
        .filter((r) => r.month < term)
        .map((r) => ({
          date: at(r.month, 3),
          amount: amount.times(r.pct).div(100).toDecimalPlaces(2).toFixed(2),
          fee: d(r.fee).div(100).toFixed(2),
        }));
    }
    if (daily && !(loan.deferrals as unknown[] | undefined)?.length) {
      loan.paymentDateChanges = [
        ...new Map(x.moves.map((m) => [Math.min(m.k, 12), m.shift])).entries(),
      ]
        .sort((a, b) => a[0] - b[0])
        .map(([k, shift]) => ({
          paymentNumber: k,
          date: addDays(addMonths(firstPaymentDate, k - 1), shift),
        }));
    }
    if (x.extraCents) {
      loan.recurringExtras = [
        {
          amount: d(x.extraCents).div(100).toFixed(2),
          frequency: 'per-payment',
          startDate: firstPaymentDate,
        },
      ];
    }
    return loan;
  });

describe('Phase 3 structures keep every invariant', () => {
  it('every generated advanced loan passes every check', () => {
    let accepted = 0;
    fc.assert(
      fc.property(advancedArb, (loan) => {
        const r = calculateLoan(loan);
        // A few random combinations are legitimately rejected (for example a moved payment date
        // landing before the previous payment); skip those, but most must be accepted.
        if (!r.ok) return;
        accepted++;
        const failed = r.result.invariants.filter((c) => !c.passed);
        expect(failed, JSON.stringify({ loan, failed })).toEqual([]);
        const s = r.result.summary;
        expect(r.result.schedule.at(-1)?.endingBalance).toBe('0.00');
        expect(
          d(s.totalPayments)
            .minus(s.openingBalance)
            .minus(s.totalInterest)
            .minus(sumFees(r.result.schedule))
            .eq(0),
        ).toBe(true);
      }),
      {
        numRuns: Number(process.env.PROPERTY_RUNS ?? 400),
        ...(process.env.SEED ? { seed: Number(process.env.SEED) } : {}),
      },
    );
    expect(accepted).toBeGreaterThan(Number(process.env.PROPERTY_RUNS ?? 400) * 0.7);
  });
});

function sumFees(rows: { fees: string }[]): ReturnType<typeof d> {
  return rows.reduce((a, r) => a.plus(r.fees), d(0));
}

describe('regressions found by the property test', () => {
  it('a daily simple interest recast lump pays carried interest first (seed 502398934)', () => {
    // 0% loan whose rate rises the day after the first payment while the payment is kept, so
    // interest is carried unpaid; the second recast lump clears the loan and must clear that too.
    const r = calculateLoan({
      loanAmount: '1000.00',
      annualRatePercent: '0.00',
      termMonths: 186,
      frequency: 'monthly',
      accrualMethod: 'daily-simple',
      dayCount: 'actual/365',
      startDate: '2020-01-01',
      firstPaymentDate: '2020-02-04',
      rateChanges: [{ date: '2020-02-05', ratePercent: '6.42' }],
      rateChangePayment: 'keep',
      recasts: [
        { date: '2020-02-04', amount: '450.00', fee: '0.00' },
        { date: '2029-01-04', amount: '550.00', fee: '0.00' },
      ],
    });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    expect(r.result.invariants.filter((c) => !c.passed)).toEqual([]);
    const last = r.result.schedule.at(-1)!;
    expect(last.endingBalance).toBe('0.00');
    expect(last.unpaidInterest).toBe('0.00');
    expect(last.interest).toBe('2.95');
    expect(last.totalPayment).toBe('543.85');
  });
});
