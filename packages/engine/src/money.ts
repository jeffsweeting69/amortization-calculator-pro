import DecimalBase from 'decimal.js';

/**
 * The engine's own Decimal constructor. 34 significant digits (IEEE 754 decimal128),
 * so every intermediate value carries far more precision than a cent needs.
 * Money is never held in a JavaScript number.
 */
export const Decimal = DecimalBase.clone({
  precision: 34,
  rounding: DecimalBase.ROUND_HALF_UP,
  toExpNeg: -40,
  toExpPos: 40,
});
export type Decimal = InstanceType<typeof Decimal>;
export type DecimalInput = Decimal | string | number;

export const ZERO = new Decimal(0);
export const ONE = new Decimal(1);
export const CENT = new Decimal('0.01');

export const d = (value: DecimalInput): Decimal => new Decimal(value);

/** How a posted amount (interest, payment) is rounded to the cent. */
export type RoundingMode = 'half-up' | 'half-even' | 'up' | 'down';

const MODE: Record<RoundingMode, DecimalBase.Rounding> = {
  'half-up': Decimal.ROUND_HALF_UP,
  'half-even': Decimal.ROUND_HALF_EVEN,
  up: Decimal.ROUND_UP,
  down: Decimal.ROUND_DOWN,
};

export function roundMoney(value: Decimal, mode: RoundingMode = 'half-up'): Decimal {
  return value.toDecimalPlaces(2, MODE[mode]);
}

/** Fixed two-decimal string, e.g. "1199.10". Used for all serialized money. */
export function money(value: Decimal): string {
  // Never print "-0.00".
  return value.isZero() ? '0.00' : value.toFixed(2);
}

export function sum(values: Iterable<Decimal>): Decimal {
  let total = ZERO;
  for (const v of values) total = total.plus(v);
  return total;
}
