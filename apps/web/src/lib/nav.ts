/** Site navigation from spec section 4. Items not built yet are shown as "coming", not as links. */
export interface NavItem {
  label: string;
  href: string;
  /** Phase that delivers the page; undefined when it is live. */
  comingInPhase?: number;
}

export const PRIMARY_NAV: NavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Loan Calculator', href: '/loan-calculator/' },
  { label: 'Amortization Schedule', href: '/amortization-schedule/', comingInPhase: 2 },
  { label: 'Extra Payment Calculator', href: '/extra-payment-calculator/', comingInPhase: 2 },
  { label: 'Loan Comparison', href: '/loan-comparison/', comingInPhase: 4 },
  { label: 'Refinance Calculator', href: '/refinance-calculator/', comingInPhase: 4 },
  { label: 'Mortgage Calculator', href: '/mortgage-calculator/', comingInPhase: 4 },
  { label: 'Advanced Calculators', href: '/calculators/', comingInPhase: 3 },
  { label: 'Education Center', href: '/learn/', comingInPhase: 5 },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: 'How we calculate', href: '/methodology/' },
  { label: 'Saved Scenarios', href: '/scenarios/', comingInPhase: 5 },
  { label: 'Payment Tracker', href: '/tracker/', comingInPhase: 5 },
  { label: 'Reports & Downloads', href: '/reports/', comingInPhase: 2 },
  { label: 'Help & Tutorials', href: '/help/', comingInPhase: 5 },
];
