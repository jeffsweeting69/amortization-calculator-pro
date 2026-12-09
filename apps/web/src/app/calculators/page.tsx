import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { MORE_CALCULATORS, SPEC_CALCULATORS } from '@/lib/calculators';
import { CalculatorList } from './CalculatorList';

export const metadata: Metadata = pageMetadata({
  path: '/calculators/',
  title: 'Advanced Loan Calculators',
  description:
    'Free loan calculators for ARMs, interest-only, balloon, recast, negative amortization, daily simple interest, deferment and more. No registration.',
});

export default function CalculatorsPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Advanced loan calculators</h1>
        <p className="mt-2 text-muted">
          Every calculator uses the same engine and the same checks. If you came here from a
          calculation, each link opens with your loan already filled in.
        </p>
      </div>
      <h2 className="mb-3 text-lg font-semibold">Calculator library</h2>
      <CalculatorList items={SPEC_CALCULATORS} label="Calculator library" />
      <h2 className="mt-8 mb-3 text-lg font-semibold">More loan structures</h2>
      <CalculatorList items={MORE_CALCULATORS} label="More loan structures" />
    </>
  );
}
