import type { Metadata } from 'next';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = {
  title: 'Extra Payment Calculator',
  description:
    'See how extra payments, lump sums and accelerated biweekly or weekly payments change your payoff date and total interest. Free, no registration.',
};

export default function ExtraPaymentPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Extra payment calculator</h1>
        <p className="mt-2 text-muted">
          Add recurring extra payments, one-time lump sums, or switch to accelerated biweekly or
          weekly payments, and compare the result with your loan as written.
        </p>
      </div>
      <LoanCalculator variant="extra" />
    </>
  );
}
