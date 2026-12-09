import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { AffordabilityCalculator } from '@/components/tools/Planners';

export const metadata: Metadata = pageMetadata({
  path: '/affordability-calculator/',
  title: 'Mortgage Affordability Calculator',
  description:
    'How much house you can afford from income, debts, down payment, rate, taxes, insurance and PMI. Free, no registration.',
});

export default function AffordabilityCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Mortgage affordability calculator</h1>
        <p className="mt-2 text-muted">
          {
            'The highest home price whose full monthly cost (principal, interest, taxes, insurance, PMI and dues) fits your income and debts.'
          }
        </p>
      </div>
      <AffordabilityCalculator />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">The ratios</h3>
            <p className="mt-1 text-muted">
              {
                'Lenders look at housing cost as a share of gross income (often up to 28%) and all debt payments including housing (often up to 36%, sometimes more). The lower limit sets the price.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
