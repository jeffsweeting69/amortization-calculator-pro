import type { IsoDate } from './dates';
import type { DayCount } from './daycount';
import type { Frequency } from './frequency';
import type { AccrualMethod, LoanInput } from './validation';

/** One row of the amortization schedule. Money values are fixed two-decimal strings. */
export interface ScheduleRow {
  /** Row index, 1-based. */
  number: number;
  /** Scheduled payment number, or null for an extra payment made on its own date or a deferment. */
  paymentNumber: number | null;
  kind: 'scheduled' | 'extra' | 'deferral';
  date: IsoDate;
  beginningBalance: string;
  scheduledPayment: string;
  additionalPayment: string;
  totalPayment: string;
  interest: string;
  principal: string;
  fees: string;
  endingBalance: string;
  cumulativeInterest: string;
  cumulativePrincipal: string;
  /** Annual note rate in effect for the row, percent with 3 decimals. */
  ratePercent: string;
  /** Daily simple interest: interest accrued but not yet paid after this row. */
  unpaidInterest: string;
  /** What happened at this row: rate change, end of interest-only period, recast, ... */
  events: PaymentEvent[];
  isFinal: boolean;
  includesBalloon: boolean;
}

export type PaymentEvent =
  | 'rate-change'
  | 'interest-only'
  | 'interest-only-ends'
  | 'deferral'
  | 'deferral-ends'
  | 'recast'
  | 'payment-adjustment'
  | 'balance-cap'
  | 'payment-step';

/** A point where the scheduled payment changes. */
export interface PaymentChange {
  paymentNumber: number;
  date: IsoDate;
  payment: string;
  ratePercent: string;
  events: PaymentEvent[];
}

/** One ARM rate adjustment, with the cap bounds it was held within. */
export interface ArmAdjustmentSummary {
  paymentNumber: number;
  date: IsoDate;
  indexPercent: string;
  fullyIndexedPercent: string;
  ratePercent: string;
  lowPercent: string;
  highPercent: string;
}

export interface PaymentBreakdown {
  date: IsoDate;
  payment: string;
  principal: string;
  interest: string;
  fees: string;
}

export interface LoanSummary {
  /** Amount borrowed before fees: loan amount minus down payment. */
  principalBorrowed: string;
  downPayment: string;
  financedFees: string;
  originationFees: string;
  /** Origination and financed fees: the fees that are finance charges. */
  totalFees: string;
  /** Third-party closing costs paid in cash: in the total cost, not in the APR or finance charge. */
  closingCosts: string;
  /** Interest added to the balance during a grace period. */
  capitalizedInterest: string;
  /** Balance on the note: principal borrowed plus financed fees. */
  openingBalance: string;
  /** The scheduled payment used: the required payment, or the larger amount the borrower chose. */
  regularPayment: string;
  /** The payment that repays the loan over its full term. */
  requiredPayment: string;
  /** Scheduled payments actually made (extra-only payments are not counted). */
  numberOfPayments: number;
  scheduledNumberOfPayments: number;
  firstPayment: PaymentBreakdown;
  finalPayment: PaymentBreakdown;
  balloonAmount: string;
  /** Extra principal paid beyond the scheduled payments. */
  totalExtraPayments: string;
  payoffDate: IsoDate;
  totalPrincipal: string;
  totalInterest: string;
  totalPayments: string;
  /** Everything the loan costs: all payments plus fees and closing costs paid at closing. */
  totalLoanCost: string;
  /** Total loan cost plus the down payment. */
  totalCostWithDownPayment: string;
  /** Regulation Z amount financed: principal borrowed minus prepaid finance charges. */
  amountFinanced: string;
  /** Regulation Z finance charge: interest, all fees and prepaid interest. */
  financeCharge: string;
  /**
   * Interest for odd days before the first regular period (standard accrual only), collected at
   * closing. Counted in the APR and finance charge; not part of the schedule or total interest.
   */
  prepaidInterest: string;
  noteRatePercent: string;
  /** The first scheduled payment (interest only, a starting payment, or the level payment). */
  initialPayment: string;
  /** Every change in the scheduled payment, starting with the first payment. Interest-only
   * periods appear once, at their start. */
  paymentChanges: PaymentChange[];
  /** Highest balance the loan reaches, and when (above the opening balance only with negative amortization or deferments). */
  maxBalance: string;
  maxBalanceDate: IsoDate;
  interestOnlyPayments: number;
  /** Scheduled payments whose amount did not cover the interest due. */
  negativeAmortizationPayments: number;
  /** Highest and lowest note rate over the loan, in percent. */
  highestRatePercent: string;
  lowestRatePercent: string;
  armAdjustments: ArmAdjustmentSummary[];
  /** Computed APR, percent with 3 decimals, or null when undefined. */
  aprPercent: string | null;
  statedAprPercent: string | null;
}

export interface Methodology {
  accrualMethod: AccrualMethod;
  label: string;
  description: string;
  frequency: Frequency;
  periodsPerYear: number;
  dayCount: DayCount | null;
  /** Periodic rate as a percent, for the standard method. */
  periodicRatePercent: string | null;
  interestRounding: string;
  paymentRounding: string;
  aprMethod: string;
  assumptions: string[];
  warnings: string[];
}

export interface InvariantCheck {
  id: string;
  description: string;
  passed: boolean;
  detail?: string;
}

/** Original loan versus the same loan with a change (extra payments, a new frequency...). */
export interface LoanComparison {
  originalPayoffDate: IsoDate;
  newPayoffDate: IsoDate;
  originalTotalInterest: string;
  newTotalInterest: string;
  interestSaved: string;
  originalNumberOfPayments: number;
  newNumberOfPayments: number;
  paymentsEliminated: number;
  /** Time between the two payoff dates. Negative values mean the new loan runs longer. */
  timeSaved: { months: number; days: number };
  originalLoanCost: string;
  newLoanCost: string;
  costSaved: string;
  totalExtraPayments: string;
}

export interface LoanResult {
  input: LoanInput;
  summary: LoanSummary;
  schedule: ScheduleRow[];
  methodology: Methodology;
  /** Present when the loan has extra payments: the same loan without them, compared. */
  extraPaymentComparison?: LoanComparison;
  invariants: InvariantCheck[];
  /** True when every invariant passed. Results that fail must not be shown as numbers. */
  valid: boolean;
  /** Every number here is a model estimate, not lender data. */
  dataKind: 'modeled-estimate';
  engineVersion: string;
}
