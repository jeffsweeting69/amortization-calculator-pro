import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/interest-only-calculator/',
  title: 'Interest-Only Loan Calculator',
  description:
    'Interest-only loan calculator: payment during and after the interest-only period, payment jump, and total interest compared with a standard loan. Free, no registration.',
});

export default function InterestOnlyCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Interest-only loan calculator</h1>
        <p className="mt-2 text-muted">
          Pay only the interest for a set time, then repay the loan over what is left of the term.
          See the payment during and after the interest-only period, and what it costs compared with
          repaying from the start.
        </p>
      </div>
      <LoanCalculator variant="interest-only" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Why the payment jumps</h3>
            <p className="mt-1 text-muted">
              During the interest-only period the balance does not go down. When it ends, the whole
              balance must be repaid over fewer years, so the payment rises, often by a third or
              more.
            </p>
          </div>
          <div>
            <h3 className="font-medium">What it costs</h3>
            <p className="mt-1 text-muted">
              Because the balance stays high for longer, you pay more interest in total. The
              comparison shows the difference against a loan repaid from the first payment.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
