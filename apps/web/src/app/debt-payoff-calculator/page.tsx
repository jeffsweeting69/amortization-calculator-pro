import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { DebtPayoffCalculator } from '@/components/tools/Planners';

export const metadata: Metadata = pageMetadata({
  path: '/debt-payoff-calculator/',
  title: 'Debt Payoff Calculator: Avalanche vs Snowball',
  description:
    'Debt payoff planner comparing avalanche, snowball and minimum payments: debt-free date and total interest. Free, no registration.',
});

export default function DebtPayoffCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Debt payoff calculator</h1>
        <p className="mt-2 text-muted">
          {
            'Plan paying off several debts with one monthly budget. Compares the avalanche and snowball methods with paying only the minimums.'
          }
        </p>
      </div>
      <DebtPayoffCalculator />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Avalanche or snowball?</h3>
            <p className="mt-1 text-muted">
              {
                'Avalanche (highest rate first) always costs the least interest. Snowball (smallest balance first) clears whole debts sooner, which some people find easier to stick with. Both beat paying only the minimums by a wide margin.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
