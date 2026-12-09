import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/custom-payment-calculator/',
  title: 'Deferment and Custom Payment Calculator',
  description:
    'Loan calculator for deferment, forbearance and graduated or custom payment amounts. Free, no registration.',
});

export default function CustomPaymentCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Deferment and custom payment calculator</h1>
        <p className="mt-2 text-muted">
          Pause payments with a deferment or forbearance, or set your own payment amounts for a
          graduated or seasonal plan, and see the effect on the balance, interest and payoff.
        </p>
      </div>
      <LoanCalculator variant="custom" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Deferment and forbearance</h3>
            <p className="mt-1 text-muted">
              No payments are due during a pause, and later due dates move back. Interest usually
              keeps accruing and is added to the balance at the end (capitalized). Subsidized
              federal student loans are an exception: choose Forgiven for those.
            </p>
          </div>
          <div>
            <h3 className="font-medium">Custom payments</h3>
            <p className="mt-1 text-muted">
              Set the payment from a given payment number on. If the payments you set are too low to
              repay the loan in time, the last payment pays off whatever is left, and the calculator
              warns you.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
