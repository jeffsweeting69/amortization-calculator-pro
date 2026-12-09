import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/apr-calculator/',
  title: 'APR and Fee Calculator',
  description:
    'Compute APR from the interest rate and loan fees using the Regulation Z actuarial method. Free, no registration.',
});

export default function AprCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">APR and fee calculator</h1>
        <p className="mt-2 text-muted">
          {
            'See how fees turn a note rate into an APR, using the Regulation Z method lenders must follow.'
          }
        </p>
      </div>
      <LoanCalculator variant="apr" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Which fees count</h3>
            <p className="mt-1 text-muted">
              {
                'Origination fees, points and most lender charges are finance charges. Fees paid to third parties, such as appraisal and title, usually are not. Enter fees paid at closing and fees added to the loan in the loan form.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
