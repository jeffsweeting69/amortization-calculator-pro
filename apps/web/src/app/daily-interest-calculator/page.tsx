import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/daily-interest-calculator/',
  title: 'Daily Simple Interest Calculator',
  description:
    'Daily simple interest calculator for auto and personal loans: effect of early and late payments on interest and the final payment. Free, no registration.',
});

export default function DailyInterestCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Daily simple interest calculator</h1>
        <p className="mt-2 text-muted">
          Most auto loans and many personal loans charge interest for each day since your last
          payment. See what paying early or late does to your interest and your final payment.
        </p>
      </div>
      <LoanCalculator variant="daily" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Why payment dates matter</h3>
            <p className="mt-1 text-muted">
              With daily simple interest, a payment made late pays more interest and less principal.
              Paying a few days early does the opposite. Over the loan, the final payment absorbs
              the difference.
            </p>
          </div>
          <div>
            <h3 className="font-medium">Late fees are separate</h3>
            <p className="mt-1 text-muted">
              This calculator shows interest only. Your lender may also charge a late fee after a
              grace period, which is not included here.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
