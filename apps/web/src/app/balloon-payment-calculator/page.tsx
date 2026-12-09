import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/balloon-payment-calculator/',
  title: 'Balloon Payment Calculator',
  description:
    'Balloon payment calculator: monthly payment, balloon amount due at the end of the term, and total interest. Free, no registration.',
});

export default function BalloonPaymentCalculatorPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Balloon payment calculator</h1>
        <p className="mt-2 text-muted">
          Payments are set as if the loan ran for a long amortization period, but the remaining
          balance is due as one large payment at the end of a shorter term.
        </p>
      </div>
      <LoanCalculator variant="balloon" />
      <section aria-labelledby="about-heading" className="mt-10 max-w-3xl text-sm">
        <h2 id="about-heading" className="text-lg font-semibold">
          Good to know
        </h2>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h3 className="font-medium">Planning for the balloon</h3>
            <p className="mt-1 text-muted">
              Most borrowers refinance or sell before the balloon is due. If rates are higher then,
              or the property is worth less, that can be hard. Know the balloon amount and the date
              before you sign.
            </p>
          </div>
          <div>
            <h3 className="font-medium">A fixed balloon amount</h3>
            <p className="mt-1 text-muted">
              If your loan sets the balloon as a dollar amount instead, enter it in the Balloon
              payment field in Loan basics and leave the amortization period empty.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
