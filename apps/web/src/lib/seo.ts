import type { FormState } from './form';

export interface Landing {
  path: string;
  /** Search title (the page's <title>, before the site name). */
  title: string;
  description: string;
  h1: string;
  intro: string;
  /** Example loan shown when the address holds no loan. */
  example?: Partial<FormState>;
  sections: { heading: string; paragraphs: string[] }[];
  faqs: { q: string; a: string }[];
  related: { label: string; href: string }[];
}

const NO_CATCH =
  'Yes. Every calculator, schedule, chart and download is free, with no registration, no email and nothing locked. Calculations run in your browser.';

export const LANDINGS: Record<string, Landing> = {
  home: {
    path: '/',
    title: 'Free Amortization Calculator: payments, schedules and APR',
    description:
      'Free amortization calculator for any US loan: payment, full amortization schedule, total interest, payoff date and Regulation Z APR. No registration, no paywalls.',
    h1: 'Free loan and amortization calculator',
    intro:
      'Payment, full schedule, total interest, payoff date and APR for mortgages, auto, personal, student and business loans. No sign-up, no email, nothing locked. Change any number and everything updates instantly.',
    sections: [
      {
        heading: 'What this calculator shows',
        paragraphs: [
          'Enter the amount, rate and term to see the payment and a complete amortization schedule: every payment split into interest and principal, with the balance after each one. Totals show how much interest the loan costs over its life and when it will be paid off.',
          'Because lenders calculate interest in different ways, you can match yours: a monthly rate, actual days with a 365 or 360-day year, or 30/360. Every result names the method it used and passes a set of accuracy checks before any number is shown.',
        ],
      },
      {
        heading: 'Go further with the same loan',
        paragraphs: [
          'The loan you enter follows you to the schedule explorer, extra payment calculator and reports. Save it in your browser, compare it with other loans, or track the payments you actually make.',
        ],
      },
    ],
    faqs: [
      { q: 'Is this amortization calculator really free?', a: NO_CATCH },
      {
        q: 'How is the monthly payment calculated?',
        a: 'For a fixed-rate loan, the payment is the level amount that repays the balance with interest over the term: P × r ÷ (1 − (1 + r)^−n), where r is the rate per payment and n the number of payments, rounded to the cent. The last payment absorbs any rounding.',
      },
      {
        q: 'Why is my lender’s figure slightly different?',
        a: 'Lenders differ in how they count days, round interest and handle the first period. Match the interest method and rounding to your loan documents for the closest result. Your lender’s statement is always the official figure.',
      },
    ],
    related: [
      { label: 'Amortization schedule', href: '/amortization-schedule/' },
      { label: 'Extra payment calculator', href: '/extra-payment-calculator/' },
      { label: 'What amortization means', href: '/learn/what-is-amortization/' },
    ],
  },
  'loan-calculator': {
    path: '/loan-calculator/',
    title: 'Free Loan Payment Calculator',
    description:
      'Calculate any fixed-rate loan payment with a full amortization schedule, total interest, payoff date and Regulation Z APR. Free, no registration.',
    h1: 'Loan payment calculator',
    intro:
      'Enter your loan as it appears on your paperwork. Choose how your lender charges interest under “Interest method and rounding” for the closest match to your statements.',
    sections: [
      {
        heading: 'Payment, total cost and APR',
        paragraphs: [
          'The payment covers interest and repays principal over the term you choose. Total interest and total cost show what the loan costs in dollars; the APR adds fees paid to get the loan and states it as a yearly rate, calculated with the Regulation Z actuarial method.',
          'Weekly, biweekly, semi-monthly, monthly, quarterly and annual payments are supported, along with grace periods, financed fees and a balloon at the end.',
        ],
      },
    ],
    faqs: [
      { q: 'Is the loan payment calculator free?', a: NO_CATCH },
      {
        q: 'Does the payment include taxes and insurance?',
        a: 'No. This is principal and interest. For a mortgage with property tax, homeowners insurance, PMI and HOA dues, use the mortgage calculator.',
      },
      {
        q: 'What is the difference between the interest rate and the APR?',
        a: 'The interest rate (note rate) sets the interest charged and the payment. The APR also counts fees paid to get the loan, so it is higher when there are fees. It is the better number for comparing offers with the same term.',
      },
    ],
    related: [
      { label: 'Mortgage calculator', href: '/mortgage-calculator/' },
      { label: 'APR versus interest rate', href: '/learn/apr-vs-interest-rate/' },
      { label: 'Loan comparison', href: '/loan-comparison/' },
    ],
  },
  'mortgage-amortization-schedule': {
    path: '/mortgage-amortization-schedule/',
    title: 'Free Mortgage Amortization Schedule',
    description:
      'Full mortgage amortization schedule by month and year: interest, principal and balance for every payment, with extra payments, PDF, Excel and CSV downloads. Free.',
    h1: 'Mortgage amortization schedule',
    intro:
      'Every payment of your mortgage, grouped by year, with interest, principal and the balance after each one. Search, sort, add extra payments, and download the full schedule.',
    example: {
      loanType: 'mortgage',
      loanAmount: '400000',
      downPayment: '80000',
      rate: '6.5',
      termYears: '30',
    },
    sections: [
      {
        heading: 'Reading your mortgage schedule',
        paragraphs: [
          'Each row is one payment. Interest is the balance before the payment times the monthly rate; principal is the rest of the payment; the new balance is the old one minus the principal. Early in a 30-year mortgage, most of each payment is interest.',
          'Yearly totals show how much interest you pay each year and how fast the balance falls. Filter by year or search for a date to find any payment.',
        ],
      },
      {
        heading: 'Taxes, insurance and escrow',
        paragraphs: [
          'Your monthly mortgage statement may include property tax and insurance collected into escrow. Those are not part of the amortization schedule, which covers principal and interest only. The mortgage calculator adds them to show the full monthly cost.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Can I download my mortgage amortization schedule?',
        a: 'Yes. The reports page creates a PDF report, an Excel workbook and CSV files of the full schedule in your browser, free and without an account.',
      },
      {
        q: 'How do extra payments change the schedule?',
        a: 'Extra principal reduces the balance right away, so every later payment carries less interest and the loan ends sooner. Add recurring or one-time extra payments and the schedule shows the new payoff date and the interest saved.',
      },
      { q: 'Is this mortgage schedule free?', a: NO_CATCH },
    ],
    related: [
      { label: 'Mortgage calculator', href: '/mortgage-calculator/' },
      {
        label: 'How to read an amortization schedule',
        href: '/learn/reading-an-amortization-schedule/',
      },
      { label: 'Reports and downloads', href: '/reports/' },
    ],
  },
  'auto-loan-calculator': {
    path: '/auto-loan-calculator/',
    title: 'Free Auto Loan Amortization Calculator',
    description:
      'Car loan payment, amortization schedule, total interest and APR, with down payment or trade-in, dealer fees and daily simple interest. Free, no registration.',
    h1: 'Auto loan amortization calculator',
    intro:
      'Work out the payment on a new or used car loan, see where every payment goes, and find out what paying a little extra would save.',
    example: {
      loanType: 'auto',
      loanAmount: '38000',
      downPayment: '5000',
      rate: '7.25',
      termYears: '5',
      originationFees: '0',
    },
    sections: [
      {
        heading: 'How car loans charge interest',
        paragraphs: [
          'Many auto loans use daily simple interest: interest builds up each day on the balance, and each payment pays the interest since the last one before reducing principal. Paying a few days early saves a little; paying late costs a little more. Choose “Daily simple interest” under “Interest method and rounding” to model it.',
          'Enter the price less your down payment and trade-in as the amount financed. Dealer and documentation fees rolled into the loan go in “Fees added to the loan”, so they show up in the APR.',
        ],
      },
      {
        heading: 'Choosing a term',
        paragraphs: [
          'Longer terms lower the payment but add interest, and the car may be worth less than you owe for longer. Compare 48, 60 and 72 months side by side with the loan comparison tool.',
        ],
      },
    ],
    faqs: [
      { q: 'Is the auto loan calculator free?', a: NO_CATCH },
      {
        q: 'Does paying my car loan early save money?',
        a: 'With daily simple interest, yes: interest is charged only on the days the balance is outstanding, so paying early or paying extra reduces interest. Check your contract for any prepayment penalty.',
      },
      {
        q: 'Should I include sales tax?',
        a: 'If you are financing the tax and registration, add them to the amount financed. If you pay them in cash, leave them out.',
      },
    ],
    related: [
      { label: 'Daily interest calculator', href: '/daily-interest-calculator/' },
      { label: 'Loan comparison', href: '/loan-comparison/' },
      { label: 'Extra payment calculator', href: '/extra-payment-calculator/' },
    ],
  },
  'personal-loan-calculator': {
    path: '/personal-loan-calculator/',
    title: 'Free Personal Loan Calculator',
    description:
      'Personal loan payment, total interest and true APR including origination fees, with a full amortization schedule. Free, no registration, no credit check.',
    h1: 'Personal loan calculator',
    intro:
      'See the monthly payment, the total you will repay and the APR once the origination fee is counted. No sign-up and no credit check: this only calculates.',
    example: {
      loanType: 'personal',
      loanAmount: '15000',
      downPayment: '0',
      rate: '11.5',
      termYears: '3',
      originationFees: '450',
    },
    sections: [
      {
        heading: 'Origination fees and APR',
        paragraphs: [
          'Many personal loans charge an origination fee, often taken out of the money you receive. Enter it under fees: the payment does not change, but the APR rises because you are paying the same interest for less money in hand.',
          'Comparing offers by APR and total cost, not just by payment, shows which loan is actually cheaper.',
        ],
      },
      {
        heading: 'Paying it off sooner',
        paragraphs: [
          'Most personal loans have fixed payments and no prepayment penalty. Extra payments go to principal and shorten the loan; the extra payment calculator shows how much interest that saves.',
        ],
      },
    ],
    faqs: [
      { q: 'Is the personal loan calculator free?', a: NO_CATCH },
      {
        q: 'Does using this calculator affect my credit?',
        a: 'No. Nothing you enter leaves your browser, and no lender is contacted.',
      },
      {
        q: 'What is a typical personal loan term?',
        a: 'Terms of two to five years are common. A longer term lowers the payment but increases the total interest.',
      },
    ],
    related: [
      { label: 'APR calculator', href: '/apr-calculator/' },
      { label: 'Debt payoff calculator', href: '/debt-payoff-calculator/' },
      { label: 'Loan comparison', href: '/loan-comparison/' },
    ],
  },
  'extra-payment-calculator': {
    path: '/extra-payment-calculator/',
    title: 'Extra Payment Calculator',
    description:
      'See how extra payments, lump sums and accelerated biweekly or weekly payments change your payoff date and total interest. Free, no registration.',
    h1: 'Extra payment calculator',
    intro:
      'Add recurring extra payments, one-time lump sums, or switch to accelerated biweekly or weekly payments, and compare the result with your loan as written.',
    sections: [
      {
        heading: 'Why extra principal saves so much',
        paragraphs: [
          'Interest is charged on the balance. Every extra dollar of principal stops interest from building on that dollar for the rest of the loan, so later payments carry less interest and more principal. The loan ends sooner and the total interest falls.',
          'Your required payment does not change. Extra payments are optional, and the comparison shows the loan with and without them so you can see the difference in months and dollars.',
        ],
      },
    ],
    faqs: [
      { q: 'Is the extra payment calculator free?', a: NO_CATCH },
      {
        q: 'Is it better to pay extra monthly or make a lump sum?',
        a: 'Money paid earlier saves more interest, so a lump sum today saves more than the same total spread over later months. A small monthly extra is easier to sustain. Try both and compare the interest saved.',
      },
      {
        q: 'Will my lender apply extra payments to principal?',
        a: 'Most do when you ask, but some hold extra money or apply it to future payments. Tell your lender to apply it to principal and check your next statement.',
      },
    ],
    related: [
      { label: 'Additional principal payments', href: '/learn/extra-principal-payments/' },
      { label: 'Target payoff calculator', href: '/target-payoff-calculator/' },
      { label: 'What-if lab', href: '/what-if/' },
    ],
  },
  'loan-comparison': {
    path: '/loan-comparison/',
    title: 'Loan Comparison Calculator',
    description:
      'Compare up to four loans side by side: payments, fees, APR, five-year cost, total cost and break-even. Free, no registration.',
    h1: 'Loan comparison',
    intro:
      'Compare up to four loans side by side: payment, cash at closing, interest, fees, five-year cost, balance after five years, APR and break-even.',
    sections: [
      {
        heading: 'Affordability and cost are different questions',
        paragraphs: [
          'The lowest payment is not always the cheapest loan. A longer term lowers the payment but costs more interest; points raise the cash you need but can lower the total cost if you keep the loan long enough.',
          'Every loan here is calculated by the same engine as the single-loan calculator, so the figures match what each loan shows on its own.',
        ],
      },
      {
        heading: 'Use the five-year cost if you may move',
        paragraphs: [
          'Most people sell or refinance before a mortgage ends. The five-year cost counts fees, interest and the balance still owed after five years, which is a fairer test of points and fees than the lifetime total.',
        ],
      },
    ],
    faqs: [
      { q: 'Is the loan comparison calculator free?', a: NO_CATCH },
      {
        q: 'What does break-even mean in a loan comparison?',
        a: 'It is the month when a loan with higher up-front costs (for example points) has saved enough on payments and balance to make up for them, compared with the first loan.',
      },
      {
        q: 'Can I compare loans with different terms?',
        a: 'Yes. Compare 15 and 30-year loans, different rates, fees and down payments, or interest-only and balloon structures. Break-even is shown when all loans use the same payment frequency.',
      },
    ],
    related: [
      { label: 'Saved scenarios', href: '/scenarios/' },
      { label: 'APR versus interest rate', href: '/learn/apr-vs-interest-rate/' },
      { label: 'Refinance calculator', href: '/refinance-calculator/' },
    ],
  },
  'refinance-calculator': {
    path: '/refinance-calculator/',
    title: 'Refinance Calculator with Break-Even',
    description:
      'Refinance calculator: new payment, costs, break-even month and lifetime savings against keeping your current loan. Free, no registration.',
    h1: 'Refinance calculator',
    intro:
      'Compare keeping your loan with refinancing, using your remaining balance and term as the starting point. Includes break-even, cash out, points and other terms and rates.',
    sections: [
      {
        heading: 'Two kinds of break-even',
        paragraphs: [
          'The simple break-even divides the costs by the monthly saving. The full break-even also counts the balance still owed on each loan, which matters when the new term is longer or shorter.',
        ],
      },
      {
        heading: 'A lower payment can cost more',
        paragraphs: [
          'Restarting a 30-year term lowers the payment but can add years of interest. The lifetime savings line shows the whole picture, and the alternatives table tries shorter terms and other rates.',
        ],
      },
    ],
    faqs: [
      { q: 'Is the refinance calculator free?', a: NO_CATCH },
      {
        q: 'What balance should I enter?',
        a: 'The principal balance from your latest statement, and the years and months left on the loan. The calculator starts from there, not from the original loan amount.',
      },
      {
        q: 'Should I roll closing costs into the new loan?',
        a: 'Rolling them in means less cash at closing but a larger loan with interest on the costs. Tick the option to see both versions and compare lifetime savings.',
      },
    ],
    related: [
      { label: 'Refinancing versus recasting', href: '/learn/refinancing-vs-recasting/' },
      { label: 'Mortgage recast calculator', href: '/mortgage-recast-calculator/' },
      { label: 'Loan comparison', href: '/loan-comparison/' },
    ],
  },
};

export const LANDING_PATHS = Object.values(LANDINGS).map((l) => l.path);
