import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/variable-rate-calculator/',
  title: 'Variable Rate and ARM Calculator',
  description:
    'Variable-rate and ARM loan calculator with index, margin, initial, periodic and lifetime caps, rate floor, and comparison with a fixed rate. Free, no registration.',
});

export default function VariableRateCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Variable rate and ARM calculator</h1>
        <p className="mt-2 text-muted">
          See how an adjustable-rate mortgage (ARM) or a variable-rate loan could change your
          payment. Enter the index, margin and caps from your loan documents, or test your own rate
          changes, and compare with a fixed rate.
        </p>
      </div>
      <LoanCalculator variant="variable" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">How an ARM rate is set</h3>
            <p className="mt-1 text-muted">
              After the fixed period, the new rate is the index (such as SOFR) plus your margin,
              rounded to the nearest 0.125%. Caps limit how far it can move: the first adjustment
              cap, the cap on later adjustments, and a lifetime cap above the start rate. A floor
              (often the margin) stops it falling too low.
            </p>
          </div>
          <div>
            <h3 className="font-medium">These are estimates</h3>
            <p className="mt-1 text-muted">
              No one knows future index values. The calculator holds the index at the value you
              enter unless you add changes. Test a few paths, including the worst case your caps
              allow, before you rely on the low starting payment.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
