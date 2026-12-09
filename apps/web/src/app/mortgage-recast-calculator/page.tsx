import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/mortgage-recast-calculator/',
  title: 'Mortgage Recast Calculator',
  description:
    'Mortgage recast calculator: new payment after a lump sum, recast fee, and comparison with prepaying without a recast. Free, no registration.',
});

export default function MortgageRecastCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Mortgage recast calculator</h1>
        <p className="mt-2 text-muted">
          Pay a lump sum and ask your lender to recast: the payment is recalculated on the lower
          balance over the remaining term. Compare that with prepaying without a recast, and with
          doing nothing.
        </p>
      </div>
      <LoanCalculator variant="recast" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Recast or just prepay?</h3>
            <p className="mt-1 text-muted">
              Both lower the interest you pay. A recast lowers your required payment and keeps the
              payoff date. Prepaying without a recast keeps the payment the same and ends the loan
              sooner, which usually saves more interest.
            </p>
          </div>
          <div>
            <h3 className="font-medium">Before you ask</h3>
            <p className="mt-1 text-muted">
              Not every loan can be recast. Lenders usually require a minimum lump sum (often $5,000
              to $10,000) and charge a fee. Government-backed loans (FHA, VA, USDA) generally cannot
              be recast.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
