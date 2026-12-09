import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/payment-frequency-calculator/',
  title: 'Payment Frequency Calculator',
  description:
    'Compare monthly, semimonthly, biweekly, weekly and accelerated payment schedules for the same loan. Free, no registration.',
});

export default function PaymentFrequencyCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Payment frequency calculator</h1>
        <p className="mt-2 text-muted">
          {
            'Compare paying monthly, twice a month, every two weeks or weekly, and the accelerated versions that add an extra payment each year.'
          }
        </p>
      </div>
      <LoanCalculator variant="frequency" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Biweekly is not the same as twice a month</h3>
            <p className="mt-1 text-muted">
              {
                'Every two weeks is 26 payments a year; twice a month is 24. Paying half your monthly payment every two weeks adds up to one extra monthly payment a year.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
