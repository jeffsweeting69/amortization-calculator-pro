/** The 20 calculators in spec section 12, plus the extra Phase 3 calculators, and where each lives. */
export interface CalculatorEntry {
  name: string;
  description: string;
  /** Page that does this calculation now; absent when it is still to come. */
  href?: string;
  comingInPhase?: number;
}

export const SPEC_CALCULATORS: CalculatorEntry[] = [
  {
    name: 'Loan Payment Calculator',
    description: 'Payment, total interest, payoff date and APR for any US loan.',
    href: '/loan-calculator/',
  },
  {
    name: 'Amortization Schedule Calculator',
    description: 'Every payment, searchable and sortable, with yearly and monthly totals.',
    href: '/amortization-schedule/',
  },
  {
    name: 'Early Payoff Calculator',
    description: 'How much sooner extra payments pay off the loan, and the interest saved.',
    href: '/extra-payment-calculator/',
  },
  {
    name: 'Extra Principal Calculator',
    description: 'Recurring, one-time and increasing extra principal payments.',
    href: '/extra-payment-calculator/',
  },
  {
    name: 'Biweekly Payment Calculator',
    description: 'Accelerated biweekly and weekly payments against monthly.',
    href: '/extra-payment-calculator/',
  },
  {
    name: 'Loan Interest Calculator',
    description: 'Interest paid by year and over the life of the loan.',
    comingInPhase: 4,
  },
  {
    name: 'Loan Term Calculator',
    description: 'How long a given payment takes to repay a loan.',
    comingInPhase: 4,
  },
  {
    name: 'Payment Frequency Calculator',
    description: 'Monthly, biweekly, weekly and other schedules side by side.',
    comingInPhase: 4,
  },
  {
    name: 'Loan Comparison Calculator',
    description: 'Up to four loans side by side.',
    comingInPhase: 4,
  },
  {
    name: 'Refinance Break-Even Calculator',
    description: 'When refinancing pays back its costs.',
    comingInPhase: 4,
  },
  {
    name: 'Mortgage Recast Calculator',
    description: 'New payment after a lump sum and recast, against prepaying.',
    href: '/mortgage-recast-calculator/',
  },
  {
    name: 'Balloon Payment Calculator',
    description: 'Payment and balloon due when the term is shorter than the amortization.',
    href: '/balloon-payment-calculator/',
  },
  {
    name: 'Interest-Only Loan Calculator',
    description: 'Payment during and after an interest-only period.',
    href: '/interest-only-calculator/',
  },
  {
    name: 'Variable Interest Rate Calculator',
    description: 'Rate changes and ARMs with index, margin and caps.',
    href: '/variable-rate-calculator/',
  },
  {
    name: 'Debt Payoff Calculator',
    description: 'Several debts, avalanche or snowball order.',
    comingInPhase: 4,
  },
  {
    name: 'APR and Fee Calculator',
    description: 'APR from the rate and fees, under Regulation Z.',
    comingInPhase: 4,
  },
  {
    name: 'Loan Balance Calculator',
    description: 'Balance on any date or after any payment.',
    comingInPhase: 4,
  },
  {
    name: 'Target Payoff Date Calculator',
    description: 'The extra payment needed to be debt-free by a date.',
    comingInPhase: 4,
  },
  {
    name: 'Down Payment Calculator',
    description: 'How the down payment changes the loan, PMI and cost.',
    comingInPhase: 4,
  },
  {
    name: 'Mortgage Affordability Calculator',
    description: 'Home price you can afford from income and debts.',
    comingInPhase: 4,
  },
];

export const MORE_CALCULATORS: CalculatorEntry[] = [
  {
    name: 'Negative Amortization Calculator',
    description: 'Low starting payments, balance growth, caps and resets.',
    href: '/negative-amortization-calculator/',
  },
  {
    name: 'Daily Simple Interest Calculator',
    description: 'Auto and personal loans: the cost of paying early or late.',
    href: '/daily-interest-calculator/',
  },
  {
    name: 'Deferment and Custom Payment Calculator',
    description: 'Payment pauses, forbearance and graduated payments.',
    href: '/custom-payment-calculator/',
  },
];
