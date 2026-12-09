import type { Metadata } from 'next';
import { RefinanceCalculator } from '@/components/tools/RefinanceCalculator';

export const metadata: Metadata = {
  title: 'Refinance Calculator with Break-Even',
  description:
    'Refinance calculator: new payment, costs, break-even month and lifetime savings against keeping your current loan. Free, no registration.',
};

export default function RefinanceCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Refinance calculator</h1>
        <p className="mt-2 text-muted">
          {
            'Compare keeping your loan with refinancing, using your remaining balance and term as the starting point. Includes break-even, cash out, points and other terms and rates.'
          }
        </p>
      </div>
      <RefinanceCalculator />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Two kinds of break-even</h3>
            <p className="mt-1 text-muted">
              {
                'The simple break-even divides the costs by the monthly saving. The full break-even also counts the balance still owed on each loan, which matters when the new term is longer or shorter.'
              }
            </p>
          </div>
          <div>
            <h3 className="font-medium">A lower payment can cost more</h3>
            <p className="mt-1 text-muted">
              {
                'Restarting a 30-year term lowers the payment but can add years of interest. The lifetime savings line shows the whole picture.'
              }
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
