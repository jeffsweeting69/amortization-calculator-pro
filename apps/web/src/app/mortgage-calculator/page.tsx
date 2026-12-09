import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/mortgage-calculator/',
  title: 'Mortgage Calculator with Taxes, Insurance and PMI',
  description:
    'Mortgage calculator with property tax, homeowners insurance, PMI and HOA: total monthly housing cost, PMI end date and amortization. Free, no registration.',
});

export default function MortgageCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Mortgage calculator</h1>
        <p className="mt-2 text-muted">
          {
            'Your full monthly housing cost: principal and interest, property tax, homeowners insurance, PMI and HOA dues, kept separate so you can see each one. Includes when PMI ends.'
          }
        </p>
      </div>
      <LoanCalculator variant="mortgage" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">What escrow covers</h3>
            <p className="mt-1 text-muted">
              {
                'Most lenders collect property tax and insurance (and PMI) with your payment and pay the bills for you from an escrow account. That is why your bill is larger than principal and interest.'
              }
            </p>
          </div>
          <div>
            <h3 className="font-medium">When PMI ends</h3>
            <p className="mt-1 text-muted">
              {
                'Under the Homeowners Protection Act, PMI on a conventional loan ends automatically when your balance is scheduled to reach 78% of the original value, and you can ask to cancel it at 80%. FHA mortgage insurance follows different rules.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
