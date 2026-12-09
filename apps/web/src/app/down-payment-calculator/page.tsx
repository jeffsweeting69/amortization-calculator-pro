import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/down-payment-calculator/',
  title: 'Down Payment Calculator',
  description:
    'Compare down payments of 3.5% to 25%: cash needed, monthly housing cost, PMI and total interest. Free, no registration.',
});

export default function DownPaymentCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Down payment calculator</h1>
        <p className="mt-2 text-muted">
          {
            'See how much cash each down payment needs, and what it does to your monthly cost, PMI and total interest.'
          }
        </p>
      </div>
      <LoanCalculator variant="down-payment" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Is 20% down necessary?</h3>
            <p className="mt-1 text-muted">
              {
                'No. Many loans allow 3% to 5% down. Below 20% you usually pay PMI until you reach 20% to 22% equity, so the table shows that cost alongside the cash you keep.'
              }
            </p>
          </div>
          <div>
            <h3 className="font-medium">Keep a cushion</h3>
            <p className="mt-1 text-muted">
              {
                'Putting everything into the down payment can leave you without savings for repairs and emergencies. Closing costs are extra, usually 2% to 5% of the price.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
