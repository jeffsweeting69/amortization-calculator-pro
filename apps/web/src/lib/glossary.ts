export interface Term {
  term: string;
  definition: string;
  /** Learn more: a topic or calculator on this site. */
  see?: { label: string; href: string };
}

const t = (term: string, definition: string, see?: Term['see']): Term => ({
  term,
  definition,
  see,
});

export const GLOSSARY: Term[] = [
  t(
    'Actual/360',
    'A day count that charges interest for the actual days in a period over a 360-day year, so each day costs a little more than with Actual/365.',
    { label: 'How lenders calculate interest', href: '/learn/how-lenders-calculate-interest/' },
  ),
  t(
    'Actual/365',
    'A day count that charges interest for the actual days in a period over a 365-day year.',
  ),
  t(
    'Adjustable-rate mortgage (ARM)',
    'A loan whose rate is fixed for an initial period, then resets regularly to an index plus a margin, within caps.',
    { label: 'Fixed versus variable rates', href: '/learn/fixed-vs-variable-rates/' },
  ),
  t(
    'Amortization',
    'Repaying a loan through regular payments that cover the interest and reduce the principal until the balance is zero.',
    { label: 'What amortization means', href: '/learn/what-is-amortization/' },
  ),
  t(
    'Amortization schedule',
    'A table of every payment showing its date, interest, principal and the balance afterwards.',
    { label: 'How to read a schedule', href: '/learn/reading-an-amortization-schedule/' },
  ),
  t(
    'Annual percentage rate (APR)',
    'The yearly cost of a loan including certain fees, calculated under Regulation Z so offers can be compared.',
    { label: 'APR versus note rate', href: '/learn/apr-vs-interest-rate/' },
  ),
  t(
    'Balloon payment',
    'A large final payment that repays the remaining balance of a loan whose regular payments did not fully repay it.',
    { label: 'Balloon payments', href: '/learn/balloon-payments/' },
  ),
  t(
    'Biweekly payment',
    'A payment every two weeks, 26 a year. Paying half the monthly payment biweekly adds the equivalent of one extra monthly payment a year.',
    { label: 'Payment frequency', href: '/learn/payment-frequency/' },
  ),
  t(
    'Break-even point',
    'The month when the savings from a refinance or from paying points have repaid their up-front cost.',
    { label: 'Refinance calculator', href: '/refinance-calculator/' },
  ),
  t(
    'Cap (rate cap)',
    'A limit on how much an adjustable rate can change at the first adjustment, at each later adjustment, or over the life of the loan.',
  ),
  t(
    'Capitalized interest',
    'Unpaid interest added to the loan balance, after which interest is charged on it too.',
  ),
  t(
    'Closing costs',
    'Fees paid to take out a loan, such as appraisal, title and recording fees, in addition to the down payment.',
  ),
  t(
    'Day count convention',
    'The rule for counting days and the length of a year when interest is charged by the day: 30/360, Actual/365, Actual/360 or Actual/Actual.',
  ),
  t(
    'Debt-to-income ratio (DTI)',
    'Monthly debt payments divided by gross monthly income. Lenders use front-end (housing only) and back-end (all debts) ratios.',
    { label: 'Affordability calculator', href: '/affordability-calculator/' },
  ),
  t(
    'Deferment',
    'A pause in required payments, during which interest may keep accruing and be added to the balance.',
    { label: 'Custom payment calculator', href: '/custom-payment-calculator/' },
  ),
  t(
    'Discount points',
    'Fees paid at closing to lower the interest rate. One point is 1% of the loan amount.',
  ),
  t('Down payment', 'The part of the purchase price paid in cash, so it is not borrowed.', {
    label: 'Down payment calculator',
    href: '/down-payment-calculator/',
  }),
  t('Equity', 'The part of a property you own outright: its value minus what you still owe on it.'),
  t(
    'Escrow',
    'An account the lender uses to collect part of each payment and pay property taxes and insurance for you.',
  ),
  t(
    'Extra principal payment',
    'Money paid above the required payment and applied to the balance, which shortens the loan and reduces interest.',
    { label: 'Additional principal payments', href: '/learn/extra-principal-payments/' },
  ),
  t(
    'Finance charge',
    'The cost of credit in dollars as disclosed under the Truth in Lending Act: interest plus certain fees.',
  ),
  t(
    'Forbearance',
    'A temporary reduction or pause of payments agreed with the lender, usually repaid later.',
  ),
  t(
    'Fully amortizing payment',
    'A payment large enough to repay the balance with interest by the end of the term.',
  ),
  t(
    'Index',
    'A published market rate, such as SOFR or the one-year Treasury, that an adjustable rate follows.',
  ),
  t(
    'Interest-only period',
    'A time when payments cover only the interest, so the balance does not go down.',
    { label: 'Interest-only calculator', href: '/interest-only-calculator/' },
  ),
  t(
    'Loan-to-value ratio (LTV)',
    'The loan balance divided by the property’s value. Above 80%, most conventional mortgages require PMI.',
  ),
  t('Margin', 'The fixed percentage an adjustable-rate loan adds to the index to set its rate.'),
  t(
    'Maturity date',
    'The date of the last scheduled payment, when the loan should be fully repaid.',
  ),
  t('Negative amortization', 'A growing balance because payments do not cover the interest due.', {
    label: 'Negative amortization',
    href: '/learn/negative-amortization/',
  }),
  t(
    'Note rate',
    'The interest rate written in the loan agreement, used to calculate interest and the payment.',
  ),
  t(
    'Origination fee',
    'A fee the lender charges for processing a loan, often a percentage of the amount borrowed.',
  ),
  t(
    'Payment shock',
    'A large increase in the payment, for example when an interest-only period or fixed-rate period ends.',
  ),
  t(
    'Prepayment penalty',
    'A fee some loans charge for paying off early or paying large extra amounts. Check your loan documents.',
  ),
  t('Principal', 'The amount borrowed, or the part of it still owed.', {
    label: 'Principal versus interest',
    href: '/learn/principal-vs-interest/',
  }),
  t(
    'Private mortgage insurance (PMI)',
    'Insurance that protects the lender when the down payment is under 20%. You can ask to remove it at 80% loan-to-value, and it ends automatically when the scheduled balance reaches 78% of the original value.',
    { label: 'Mortgage calculator', href: '/mortgage-calculator/' },
  ),
  t(
    'Recast',
    'Recalculating the payment over the remaining term after a lump-sum principal payment, keeping the same rate and maturity.',
    { label: 'Refinancing versus recasting', href: '/learn/refinancing-vs-recasting/' },
  ),
  t(
    'Refinance',
    'Replacing a loan with a new one, usually to change the rate or term or to take cash out.',
    { label: 'Refinance calculator', href: '/refinance-calculator/' },
  ),
  t(
    'Regulation Z',
    'The federal rule implementing the Truth in Lending Act, which sets how APR and finance charges are disclosed.',
  ),
  t(
    'Simple interest (daily)',
    'Interest charged each day on the principal only, from the date of the last payment. Paying earlier saves interest.',
    { label: 'Daily interest calculator', href: '/daily-interest-calculator/' },
  ),
  t('Term', 'How long the loan runs, from the first payment to the last.', {
    label: 'Loan term calculator',
    href: '/loan-term-calculator/',
  }),
  t('30/360', 'A day count that treats every month as 30 days and every year as 360 days.'),
  t(
    'Total interest',
    'All the interest paid over the life of the loan if every payment is made as scheduled.',
  ),
];

export const termId = (term: string) =>
  term
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
