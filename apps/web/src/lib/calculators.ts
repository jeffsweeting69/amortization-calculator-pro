/** The 20 calculators in spec section 12, plus the other calculators, and where each lives. */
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
    href: '/loan-interest-calculator/',
  },
  {
    name: 'Loan Term Calculator',
    description: 'How long a given payment takes to repay a loan.',
    href: '/loan-term-calculator/',
  },
  {
    name: 'Payment Frequency Calculator',
    description: 'Monthly, biweekly, weekly and other schedules side by side.',
    href: '/payment-frequency-calculator/',
  },
  {
    name: 'Loan Comparison Calculator',
    description: 'Up to four loans side by side.',
    href: '/loan-comparison/',
  },
  {
    name: 'Refinance Break-Even Calculator',
    description: 'When refinancing pays back its costs.',
    href: '/refinance-calculator/',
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
    href: '/debt-payoff-calculator/',
  },
  {
    name: 'APR and Fee Calculator',
    description: 'APR from the rate and fees, under Regulation Z.',
    href: '/apr-calculator/',
  },
  {
    name: 'Loan Balance Calculator',
    description: 'Balance on any date or after any payment.',
    href: '/loan-balance-calculator/',
  },
  {
    name: 'Target Payoff Date Calculator',
    description: 'The extra payment needed to be debt-free by a date.',
    href: '/target-payoff-calculator/',
  },
  {
    name: 'Down Payment Calculator',
    description: 'How the down payment changes the loan, PMI and cost.',
    href: '/down-payment-calculator/',
  },
  {
    name: 'Mortgage Affordability Calculator',
    description: 'Home price you can afford from income and debts.',
    href: '/affordability-calculator/',
  },
];

export const MORE_CALCULATORS: CalculatorEntry[] = [
  {
    name: 'Mortgage Calculator',
    description:
      'Principal and interest plus taxes, insurance, PMI and HOA, with the PMI end date.',
    href: '/mortgage-calculator/',
  },
  {
    name: 'Refinance Calculator',
    description: 'Keep your loan or refinance: payment, costs, break-even and lifetime savings.',
    href: '/refinance-calculator/',
  },
  {
    name: 'What-If Lab',
    description: 'Test extra payments, lump sums, rates, refinancing and terms side by side.',
    href: '/what-if/',
  },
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
