import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/amortization-schedule/',
  title: 'Amortization Schedule Calculator',
  description:
    'A complete, interactive amortization schedule for any fixed-rate loan: every payment, yearly and monthly totals, search, sorting, charts and free PDF, Excel and CSV downloads.',
});

export default function AmortizationSchedulePage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Amortization schedule</h1>
        <p className="mt-2 text-muted">
          See every payment of your loan: how much goes to interest and principal, and the balance
          after each one. Group by year, total by year or month, find a payment, sort any column, or
          print and download the whole schedule.
        </p>
      </div>
      <LoanCalculator variant="schedule" />
    </>
  );
}
