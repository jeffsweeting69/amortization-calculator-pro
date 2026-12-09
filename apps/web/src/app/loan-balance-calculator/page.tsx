import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/loan-balance-calculator/',
  title: 'Loan Balance Calculator',
  description:
    'Remaining loan balance after any payment or on any date, from the full amortization schedule. Free, no registration.',
});

export default function LoanBalanceCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Loan balance calculator</h1>
        <p className="mt-2 text-muted">
          {
            'Find the remaining balance on any date or after any payment, with the full schedule behind it.'
          }
        </p>
      </div>
      <LoanCalculator variant="balance" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Balance or payoff amount?</h3>
            <p className="mt-1 text-muted">
              {
                "Your lender's payoff quote also includes interest up to the payoff day and any fees, so it is a little higher than the balance shown here."
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
