import type { IsoDate } from './dates';
import type { DayCount } from './daycount';
import type { Frequency } from './frequency';
import type { AccrualMethod, LoanInput } from './validation';

/** One row of the amortization schedule. Money values are fixed two-decimal strings. */
export interface ScheduleRow {
  number: number;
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
  isFinal: boolean;
  includesBalloon: boolean;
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
  totalFees: string;
  /** Interest added to the balance during a grace period. */
  capitalizedInterest: string;
  /** Balance on the note: principal borrowed plus financed fees. */
  openingBalance: string;
  regularPayment: string;
  numberOfPayments: number;
  scheduledNumberOfPayments: number;
  firstPayment: PaymentBreakdown;
  finalPayment: PaymentBreakdown;
  balloonAmount: string;
  payoffDate: IsoDate;
  totalPrincipal: string;
  totalInterest: string;
  totalPayments: string;
  /** Everything paid to the lender: all payments plus fees paid at closing. */
  totalLoanCost: string;
  /** Total loan cost plus the down payment. */
  totalCostWithDownPayment: string;
  /** Regulation Z amount financed: principal borrowed minus prepaid finance charges. */
  amountFinanced: string;
  /** Regulation Z finance charge: interest plus all fees. */
  financeCharge: string;
  noteRatePercent: string;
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

export interface LoanResult {
  input: LoanInput;
  summary: LoanSummary;
  schedule: ScheduleRow[];
  methodology: Methodology;
  invariants: InvariantCheck[];
  /** True when every invariant passed. Results that fail must not be shown as numbers. */
  valid: boolean;
  /** Every number here is a model estimate, not lender data. */
  dataKind: 'modeled-estimate';
  engineVersion: string;
}
