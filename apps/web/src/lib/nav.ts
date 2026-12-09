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
  { label: 'Amortization Schedule', href: '/amortization-schedule/' },
  { label: 'Extra Payment Calculator', href: '/extra-payment-calculator/' },
  { label: 'Loan Comparison', href: '/loan-comparison/' },
  { label: 'Refinance Calculator', href: '/refinance-calculator/' },
  { label: 'Mortgage Calculator', href: '/mortgage-calculator/' },
  { label: 'Advanced Calculators', href: '/calculators/' },
  { label: 'Education Center', href: '/learn/' },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: 'How we calculate', href: '/methodology/' },
  { label: 'Saved Scenarios', href: '/scenarios/' },
  { label: 'Payment Tracker', href: '/tracker/' },
  { label: 'Reports & Downloads', href: '/reports/' },
  { label: 'Help & Tutorials', href: '/help/' },
  { label: 'Privacy', href: '/privacy/' },
  { label: 'Terms of use', href: '/terms/' },
];
