import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanTermCalculator } from '@/components/tools/Planners';

export const metadata: Metadata = pageMetadata({
  path: '/loan-term-calculator/',
  title: 'Loan Term Calculator',
  description:
    'How many months a given payment takes to repay a loan, with the total interest and full schedule. Free, no registration.',
});

export default function LoanTermCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Loan term calculator</h1>
        <p className="mt-2 text-muted">
          {'How long a monthly payment you choose takes to repay a loan, and what it costs.'}
        </p>
      </div>
      <LoanTermCalculator />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Payments too small</h3>
            <p className="mt-1 text-muted">
              {
                "If the payment does not cover the first month's interest, the balance never goes down. The calculator tells you the minimum."
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
