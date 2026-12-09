import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/loan-interest-calculator/',
  title: 'Loan Interest Calculator',
  description:
    'Total interest, interest by year and how front-loaded the interest is on any US loan. Free, no registration.',
});

export default function LoanInterestCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Loan interest calculator</h1>
        <p className="mt-2 text-muted">
          {
            'How much interest a loan costs in total, in the first year and the first five years, and how it changes year by year.'
          }
        </p>
      </div>
      <LoanCalculator variant="interest" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Why early payments are mostly interest</h3>
            <p className="mt-1 text-muted">
              {
                'Interest is charged on the balance, which is highest at the start. As the balance falls, more of each payment goes to principal.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
