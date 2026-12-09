import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/what-if/',
  title: 'What-If Loan Scenarios',
  description:
    'Compare what-if scenarios for your loan: extra payments, lump sums, refinancing, shorter terms and biweekly payments. Free, no registration.',
});

export default function WhatIfPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">What-if lab</h1>
        <p className="mt-2 text-muted">
          {
            'Test changes to your loan side by side: paying more, a lump sum, a different rate, refinancing later, a shorter term, biweekly payments or an extra payment each year.'
          }
        </p>
      </div>
      <LoanCalculator variant="what-if" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Your loan stays as it is</h3>
            <p className="mt-1 text-muted">
              {
                'Each scenario is a copy. Changing a scenario never changes the loan you entered, and Restore the original loan only removes the scenarios.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
