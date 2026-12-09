import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/target-payoff-calculator/',
  title: 'Target Payoff Date Calculator',
  description:
    'Find the extra payment needed to pay off a loan by a target date, and the interest it saves. Free, no registration.',
});

export default function TargetPayoffCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Target payoff date calculator</h1>
        <p className="mt-2 text-muted">
          {
            'Choose the date you want to be debt-free, and see the extra payment that gets you there.'
          }
        </p>
      </div>
      <LoanCalculator variant="target" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">How the amount is found</h3>
            <p className="mt-1 text-muted">
              {
                'We search for the smallest extra amount, to the cent, that pays the loan off on or before your date, running the full schedule each time.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
