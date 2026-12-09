import type { DemoKey } from '@/components/learn/Demos';

export interface Topic {
  slug: string;
  title: string;
  /** One sentence, used on the index and as the page description. */
  summary: string;
  demo: DemoKey;
  sections: { heading: string; paragraphs: string[] }[];
  related: { label: string; href: string }[];
}

export const TOPICS: Topic[] = [
  {
    slug: 'what-is-amortization',
    title: 'What amortization means',
    summary:
      'How a level payment repays a loan a little at a time, and why the balance falls slowly at first.',
    demo: 'walk',
    sections: [
      {
        heading: 'Paying a loan down in equal steps',
        paragraphs: [
          'An amortizing loan is repaid with a series of payments that cover the interest owed and also reduce what you borrowed. By the last payment, the balance is exactly zero.',
          'Most US mortgages, auto loans and personal loans use a level payment: the same amount every period. The lender calculates it so that, at the loan’s rate, the payments add up to the amount borrowed plus all the interest along the way.',
        ],
      },
      {
        heading: 'Why the mix changes',
        paragraphs: [
          'Each payment first pays the interest that built up since the last one. Interest is charged on the balance, so when the balance is large, most of the payment goes to interest. As the balance shrinks, interest takes less and principal gets more, even though the payment stays the same.',
          'Press Play in the example above to watch the split move from mostly interest to mostly principal over the life of the loan.',
        ],
      },
    ],
    related: [
      { label: 'Loan calculator', href: '/loan-calculator/' },
      { label: 'Amortization schedule', href: '/amortization-schedule/' },
    ],
  },
  {
    slug: 'how-lenders-calculate-interest',
    title: 'How lenders calculate interest',
    summary:
      'Monthly rate, actual days, 365 or 360-day years: the methods behind the interest on your statement.',
    demo: 'methods',
    sections: [
      {
        heading: 'The monthly method',
        paragraphs: [
          'Most fixed-rate mortgages charge one twelfth of the yearly rate each month, whatever the number of days. A $250,000 balance at 6.5% costs $1,354.17 in interest every month, February or March.',
        ],
      },
      {
        heading: 'Daily methods',
        paragraphs: [
          'Many auto loans, personal loans and lines of credit charge interest for each day. The daily rate is the yearly rate divided by 365 (or 360 for some commercial loans), so a 31-day month costs more than a 28-day one.',
          'With daily simple interest, paying a few days early saves a little interest and paying late costs a little more. The 360-day convention makes each day slightly more expensive than the 365-day one.',
        ],
      },
      {
        heading: 'Rounding',
        paragraphs: [
          'Interest is rounded to the cent each period. Our calculators round half-up by default, like most US lenders, and let you choose another rule if your loan documents say so.',
        ],
      },
    ],
    related: [
      { label: 'Daily interest calculator', href: '/daily-interest-calculator/' },
      { label: 'How we calculate', href: '/methodology/' },
    ],
  },
  {
    slug: 'principal-vs-interest',
    title: 'Principal versus interest',
    summary: 'What each part of a payment does, and how the totals add up over the years.',
    demo: 'yearly',
    sections: [
      {
        heading: 'Two jobs for one payment',
        paragraphs: [
          'Principal is the money you borrowed. Interest is what the lender charges for letting you use it. Every regular payment does both jobs: it pays the interest due, then reduces the principal with the rest.',
          'Only the principal part builds equity in a home or reduces what you owe on a car. The interest part is the cost of borrowing.',
        ],
      },
      {
        heading: 'Over the whole loan',
        paragraphs: [
          'On a 30-year mortgage at 6.5%, you pay more in interest than you borrowed. The chart below shows each year’s interest and principal: the bars stay the same height because the payment is the same, but the colors trade places.',
        ],
      },
    ],
    related: [
      { label: 'Loan interest calculator', href: '/loan-interest-calculator/' },
      { label: 'Loan balance calculator', href: '/loan-balance-calculator/' },
    ],
  },
  {
    slug: 'why-early-payments-have-more-interest',
    title: 'Why early payments contain more interest',
    summary: 'The balance is highest at the start, so interest takes most of the first payments.',
    demo: 'early',
    sections: [
      {
        heading: 'Interest follows the balance',
        paragraphs: [
          'Interest each month is the balance times the monthly rate. At the start, the balance is the full amount borrowed, so interest is at its highest. The payment is fixed, so principal gets whatever is left: very little at first.',
          'This is not a fee or a penalty built into early payments. It is simply interest on a larger balance. Every payment reduces the balance a bit, so the next one carries slightly less interest.',
        ],
      },
      {
        heading: 'What it means for you',
        paragraphs: [
          'If you sell or refinance after a few years, you will have paid mostly interest and the balance will still be high. Extra principal paid early has the biggest effect, because it stops interest from being charged on that money for the rest of the loan.',
        ],
      },
    ],
    related: [
      { label: 'Amortization schedule', href: '/amortization-schedule/' },
      { label: 'Extra payment calculator', href: '/extra-payment-calculator/' },
    ],
  },
  {
    slug: 'extra-principal-payments',
    title: 'How additional principal payments work',
    summary: 'Paying more than the required amount shortens the loan and cuts interest.',
    demo: 'extra',
    sections: [
      {
        heading: 'Where extra money goes',
        paragraphs: [
          'Money you pay above the regular payment goes straight to principal, as long as your lender applies it that way (ask, and check your statement). Your required payment usually stays the same; the loan simply ends sooner.',
          'Because the balance is lower, every later payment carries less interest and more principal. That compounding effect is why a modest extra amount can take years off a mortgage.',
        ],
      },
      {
        heading: 'Before you prepay',
        paragraphs: [
          'Check for prepayment penalties in your loan documents, keep an emergency fund, and compare with other uses of the money, such as higher-interest debt. Extra principal is not refundable: once paid, it is part of your equity, not cash.',
        ],
      },
    ],
    related: [
      { label: 'Extra payment calculator', href: '/extra-payment-calculator/' },
      { label: 'Target payoff calculator', href: '/target-payoff-calculator/' },
    ],
  },
  {
    slug: 'payment-frequency',
    title: 'Payment frequency',
    summary:
      'Monthly, biweekly and accelerated biweekly payments, and why only one of them saves real money.',
    demo: 'frequency',
    sections: [
      {
        heading: 'More payments, same total?',
        paragraphs: [
          'A true biweekly loan divides the yearly total into 26 payments. Interest is charged on a slightly lower average balance, so it saves a little, but not much.',
          'Accelerated biweekly means paying half the monthly payment every two weeks. There are 26 half-payments in a year, which is 13 monthly payments instead of 12. That extra payment each year is what shortens the loan.',
        ],
      },
      {
        heading: 'Check how your lender handles it',
        paragraphs: [
          'Some lenders hold half-payments until a full payment arrives, and some charge a fee for biweekly programs. You can get the same effect by adding one twelfth of a payment to each monthly payment.',
        ],
      },
    ],
    related: [{ label: 'Payment frequency calculator', href: '/payment-frequency-calculator/' }],
  },
  {
    slug: 'fixed-vs-variable-rates',
    title: 'Fixed versus variable rates',
    summary: 'A fixed rate never changes; an adjustable rate follows an index within caps.',
    demo: 'variable',
    sections: [
      {
        heading: 'Fixed rates',
        paragraphs: [
          'A fixed-rate loan keeps the same rate, and usually the same principal and interest payment, for its whole life. You know every payment in advance.',
        ],
      },
      {
        heading: 'Adjustable rates',
        paragraphs: [
          'An adjustable-rate mortgage (ARM) starts with a fixed period, such as 5 or 7 years. After that the rate resets regularly to an index plus a margin. Caps limit how much it can move at the first change, at each later change, and over the life of the loan.',
          'When the rate rises, the payment is recalculated over the remaining term and goes up. Nobody knows future rates, so plan for the worst case the caps allow, not just the starting payment.',
        ],
      },
    ],
    related: [{ label: 'Variable rate and ARM calculator', href: '/variable-rate-calculator/' }],
  },
  {
    slug: 'apr-vs-interest-rate',
    title: 'APR versus note interest rate',
    summary:
      'The note rate sets your payment; the APR adds fees to show the full cost of borrowing.',
    demo: 'apr',
    sections: [
      {
        heading: 'Two different numbers',
        paragraphs: [
          'The note rate is the rate in your loan agreement. It sets the interest charged each period and your payment.',
          'The annual percentage rate (APR) is required by the Truth in Lending Act (Regulation Z). It folds certain fees paid to get the loan, such as origination charges and discount points, into a yearly rate. With fees, the APR is higher than the note rate.',
        ],
      },
      {
        heading: 'Using APR well',
        paragraphs: [
          'APR is useful for comparing offers with the same term. It assumes you keep the loan to the end, so it understates the cost of fees if you sell or refinance early. Compare the five-year cost too.',
        ],
      },
    ],
    related: [
      { label: 'APR calculator', href: '/apr-calculator/' },
      { label: 'Loan comparison', href: '/loan-comparison/' },
    ],
  },
  {
    slug: 'refinancing-vs-recasting',
    title: 'Refinancing versus recasting',
    summary: 'Two ways to lower a payment: a new loan, or a lump sum on the loan you have.',
    demo: 'recast',
    sections: [
      {
        heading: 'Recasting',
        paragraphs: [
          'A recast keeps your loan, rate and payoff date. You pay a lump sum toward principal, usually with a small fee, and the lender recalculates the payment over the remaining term. The payment drops; the rate does not change.',
        ],
      },
      {
        heading: 'Refinancing',
        paragraphs: [
          'A refinance replaces your loan with a new one, often at a new rate and term, with closing costs. It can lower the rate, change the term, or take cash out. Compare the costs with the monthly saving to find the break-even point.',
          'Restarting a 30-year term lowers the payment but can add years of interest. Look at lifetime cost, not just the payment.',
        ],
      },
    ],
    related: [
      { label: 'Mortgage recast calculator', href: '/mortgage-recast-calculator/' },
      { label: 'Refinance calculator', href: '/refinance-calculator/' },
    ],
  },
  {
    slug: 'balloon-payments',
    title: 'Balloon payments',
    summary:
      'Low regular payments now, with a large final payment that must be paid or refinanced.',
    demo: 'balloon',
    sections: [
      {
        heading: 'How a balloon works',
        paragraphs: [
          'A balloon loan calculates the payment as if the loan ran for a long time, say 30 years, but ends much sooner, say 7 years. The regular payments are affordable, and the remaining balance is due all at once at the end.',
        ],
      },
      {
        heading: 'The risk',
        paragraphs: [
          'Most borrowers plan to sell or refinance before the balloon is due. If rates have risen, the property has lost value, or credit has tightened, that may not be possible. Know the balloon amount and the date from the start.',
        ],
      },
    ],
    related: [{ label: 'Balloon payment calculator', href: '/balloon-payment-calculator/' }],
  },
  {
    slug: 'negative-amortization',
    title: 'Negative amortization',
    summary:
      'When the payment does not cover the interest, the unpaid part is added to what you owe.',
    demo: 'negam',
    sections: [
      {
        heading: 'A balance that grows',
        paragraphs: [
          'If a payment is smaller than the interest due, the difference is added to the loan balance. You then pay interest on that added interest. The balance grows even though you are paying every month.',
          'Some payment-option loans and some income-driven student loan plans allow this. Loans that allow it usually have a cap: when the balance reaches a set share of the original amount, the payment jumps to the full amortizing amount.',
        ],
      },
      {
        heading: 'Why it matters',
        paragraphs: [
          'A growing balance means less equity and a larger payment later. Most US home loans made today cannot have negative amortization, but it is important to recognize it in older or specialized loans.',
        ],
      },
    ],
    related: [
      { label: 'Negative amortization calculator', href: '/negative-amortization-calculator/' },
    ],
  },
  {
    slug: 'reading-an-amortization-schedule',
    title: 'How to read an amortization schedule',
    summary: 'What each column means, and how to check a row yourself.',
    demo: 'schedule',
    sections: [
      {
        heading: 'One row per payment',
        paragraphs: [
          'An amortization schedule lists every payment: when it is due, how much goes to interest and principal, and the balance afterwards. Each row follows from the one before it.',
          'To check a row: multiply the previous balance by the periodic rate to get the interest, subtract it from the payment to get the principal, and subtract the principal from the previous balance to get the new balance.',
        ],
      },
      {
        heading: 'What else to look for',
        paragraphs: [
          'The last payment may differ by a few cents because of rounding along the way. Totals at the end show the interest over the life of the loan. If your loan has escrow, the payment on your statement also includes taxes and insurance, which are not part of the schedule.',
        ],
      },
    ],
    related: [
      { label: 'Amortization schedule', href: '/amortization-schedule/' },
      { label: 'Reports and downloads', href: '/reports/' },
    ],
  },
];

export function topic(slug: string): Topic | undefined {
  return TOPICS.find((t) => t.slug === slug);
}
