import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { PaymentTracker } from '@/components/tracker/PaymentTracker';

export const metadata: Metadata = pageMetadata({
  path: '/tracker/',
  title: 'Payment Tracker',
  description:
    'Track the payments you actually made against the projected amortization schedule, with lender-confirmed balances kept apart from estimates. Stored only in your browser.',
});

export default function TrackerPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Payment tracker</h1>
        <p className="mt-2 text-muted">
          {
            'Record the payments you make and see how they compare with the original schedule. Everything stays in this browser on this device; use a backup file on Saved Scenarios to keep a copy.'
          }
        </p>
      </div>
      <PaymentTracker />
    </>
  );
}
