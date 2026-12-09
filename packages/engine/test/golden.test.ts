import { describe, expect, it } from 'vitest';
import golden from '../../../reference/golden.json';
import { calculateLoan } from '../src';

/**
 * Golden cases from reference/reference_model.py, an independent Python implementation.
 * Every row must match to the cent.
 */
interface GoldenCase {
  input: Record<string, unknown> & { id: string };
  expected: {
    regularPayment: string;
    capitalizedInterest: string;
    requiredPayment: string;
    rows: [number | 'x' | 'd', string, string, string, string, string, string, string?, string?][];
  };
}

const fix = (v: string) => Number(v).toFixed(2);

describe('golden reference schedules', () => {
  for (const { input, expected } of golden as unknown as GoldenCase[]) {
    it(input.id, () => {
      // The schema ignores unknown keys such as the case id.
      const outcome = calculateLoan(input);
      if (!outcome.ok) throw new Error(JSON.stringify(outcome.errors));
      const { result } = outcome;
      expect(result.valid, JSON.stringify(result.invariants.filter((c) => !c.passed))).toBe(true);
      expect(result.summary.regularPayment).toBe(fix(expected.regularPayment));
      expect(result.summary.requiredPayment).toBe(fix(expected.requiredPayment));
      expect(result.summary.capitalizedInterest).toBe(fix(expected.capitalizedInterest));
      expect(result.schedule).toHaveLength(expected.rows.length);
      expected.rows.forEach(
        ([num, date, begin, pay, interest, principal, end, unpaid = '0', fee = '0'], i) => {
          const row = result.schedule[i]!;
          expect({
            num: row.kind === 'extra' ? 'x' : row.kind === 'deferral' ? 'd' : row.paymentNumber,
            date: row.date,
            begin: row.beginningBalance,
            pay: row.totalPayment,
            interest: row.interest,
            principal: row.principal,
            end: row.endingBalance,
            unpaid: row.unpaidInterest,
            fee: row.fees,
          }).toEqual({
            num,
            date,
            begin: fix(begin),
            pay: fix(pay),
            interest: fix(interest),
            principal: fix(principal),
            end: fix(end),
            unpaid: fix(unpaid),
            fee: fix(fee),
          });
        },
      );
    });
  }
});

describe('published figures', () => {
  // Widely published level payments for standard monthly mortgages.
  it.each([
    ['200000', '6', 360, '1199.10'],
    ['100000', '5', 360, '536.82'],
    ['300000', '7', 360, '1995.91'],
    ['250000', '4.5', 180, '1912.48'],
  ])('%s at %s%% for %i months pays %s', (amount, rate, term, payment) => {
    const outcome = calculateLoan({
      loanAmount: amount,
      annualRatePercent: rate,
      termMonths: term,
      startDate: '2026-01-01',
      firstPaymentDate: '2026-02-01',
    });
    expect(outcome.ok && outcome.result.summary.regularPayment).toBe(payment);
  });
});
