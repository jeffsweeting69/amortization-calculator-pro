import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/negative-amortization-calculator/',
  title: 'Negative Amortization Calculator',
  description:
    'Negative amortization calculator: balance growth, payment increase caps, balance cap and recast resets. Free, no registration.',
});

export default function NegativeAmortizationCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Negative amortization calculator</h1>
        <p className="mt-2 text-muted">
          Model a loan whose starting payment is less than the interest due, such as a
          payment-option ARM. See how the balance grows, when the payment is reset, and the payment
          shock when it is.
        </p>
      </div>
      <LoanCalculator variant="negam" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">How the balance grows</h3>
            <p className="mt-1 text-muted">
              When the payment does not cover the interest, the unpaid interest is added to the
              balance. You then pay interest on that interest, and you owe more than you borrowed.
            </p>
          </div>
          <div>
            <h3 className="font-medium">When the payment resets</h3>
            <p className="mt-1 text-muted">
              The payment usually rises by a capped amount each year. If the balance reaches the cap
              (often 110% to 125% of the original loan), or at a scheduled recast, the payment jumps
              to the full amount needed to repay the loan on time.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
