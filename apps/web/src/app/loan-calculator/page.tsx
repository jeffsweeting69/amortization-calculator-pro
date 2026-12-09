import type { Metadata } from 'next';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = {
  title: 'Free Loan Payment Calculator',
  description:
    'Calculate any fixed-rate loan payment with a full amortization schedule, total interest, payoff date and Regulation Z APR. Free, no registration.',
};

export default function LoanCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Loan payment calculator</h1>
        <p className="mt-2 text-muted">
          Enter your loan as it appears on your paperwork. Choose how your lender charges interest
          under &ldquo;Interest method and rounding&rdquo; for the closest match to your statements.
        </p>
      </div>
      <LoanCalculator />
    </>
  );
}
