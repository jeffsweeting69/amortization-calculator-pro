import type { Metadata } from 'next';
import { LoanComparison } from '@/components/tools/LoanComparison';

export const metadata: Metadata = {
  title: 'Loan Comparison Calculator',
  description:
    'Compare up to four loans side by side: payments, fees, APR, five-year cost, total cost and break-even. Free, no registration.',
};

export default function LoanComparisonPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Loan comparison</h1>
        <p className="mt-2 text-muted">
          {
            'Compare up to four loans side by side: payment, cash at closing, interest, fees, five-year cost, balance after five years, APR and break-even.'
          }
        </p>
      </div>
      <LoanComparison />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Affordability and cost are different questions</h3>
            <p className="mt-1 text-muted">
              {
                'The lowest payment is not always the cheapest loan. A longer term lowers the payment but costs more interest; points raise the cash you need but can lower the total cost if you keep the loan long enough.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
