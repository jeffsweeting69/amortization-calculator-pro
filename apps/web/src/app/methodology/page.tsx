import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  path: '/methodology/',
  title: 'How we calculate',
  description:
    'The interest methods, day counts, rounding rules, APR method and accuracy checks behind every result.',
});

const h2 = 'mt-8 text-xl font-semibold';
const p = 'mt-2 leading-relaxed';

export default function MethodologyPage() {
  return (
    <article className="max-w-3xl">
      <h1 className="text-2xl font-bold sm:text-3xl">How we calculate</h1>
      <p className={p}>
        Every result comes from one calculation engine that runs in your browser. It uses exact
        decimal arithmetic (34 significant digits), never binary floating point, so cents add up
        exactly. Every result names the method and assumptions it used. All figures are estimates;
        your lender&apos;s disclosures and statements are the official record.
      </p>

      <h2 className={h2}>Interest methods</h2>
      <dl className="mt-2 space-y-3">
        <div>
          <dt className="font-semibold">Standard fixed-rate amortization</dt>
          <dd>
            Each period charges the annual rate divided by the number of payments per year (for
            monthly, rate ÷ 12) on the balance. All periods are treated as equal. Most fixed-rate
            mortgages work this way. Days between the start date and one period before the first
            payment are not charged here; lenders usually collect them as prepaid interest at
            closing.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Monthly accrual, 30/360</dt>
          <dd>
            Interest accrues between payment dates counting every month as 30 days and the year as
            360. A long or short first period changes the first interest charge.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Actual days</dt>
          <dd>
            Interest accrues for the actual days between scheduled payment dates using the day count
            you choose: Actual/365, Actual/360, Actual/Actual (each day divided by the length of its
            own year) or 30/360.
          </dd>
        </div>
      </dl>

      <h2 className={h2}>The payment</h2>
      <p className={p}>
        For the standard method the level payment is A = P × r(1 + r)<sup>n</sup> ÷ ((1 + r)
        <sup>n</sup> − 1), where P is the balance, r the periodic rate and n the number of payments
        (A = P ÷ n at 0%). With a balloon B, the payment repays P minus the present value of B. For
        date-based methods the engine solves the level payment exactly from the actual period
        lengths. The payment is then rounded to the cent (nearest, or up if you choose), and the
        final payment is adjusted so the balance ends at exactly $0.00.
      </p>

      <h2 className={h2}>Each payment</h2>
      <p className={p}>
        Interest for the period is computed on the balance and rounded to the cent by the rule you
        choose (nearest with halves up by default). The payment covers that interest first; the rest
        reduces principal.
      </p>

      <h2 className={h2}>APR</h2>
      <p className={p}>
        The APR uses the actuarial method in Regulation Z, Appendix J. The amount financed is the
        amount borrowed minus fees paid at closing; financed fees and closing fees count as finance
        charges. The engine reproduces the five worked examples in Appendix J paragraph (c)(1)
        exactly. If you enter the APR your lender quoted, we show it beside ours and flag a gap
        above 0.125 percentage points.
      </p>

      <h2 className={h2}>Loans whose payment or rate changes</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>
          <strong>Daily simple interest</strong> (most auto and personal loans): interest accrues
          each day on the principal only, from the day of the last payment to the day of this one.
          Interest a payment does not cover is carried separately and never earns interest itself;
          extra payments pay it off before principal.
        </li>
        <li>
          <strong>Rate changes and ARMs</strong>: a new rate applies from the period that starts on
          or after its date (for daily and actual-day methods, interest is split at the change
          date). An ARM&apos;s new rate is the index plus the margin, rounded to the step, then held
          within the first, periodic and lifetime caps and the floor. The payment is recalculated to
          repay the loan over the remaining term, unless you keep the payment.
        </li>
        <li>
          <strong>Interest-only periods</strong>: each payment equals the interest; afterwards the
          payment repays the loan over the remaining term.
        </li>
        <li>
          <strong>Balloon loans</strong>: the payment is set over the amortization period; the
          remaining balance is due with the last payment of the term.
        </li>
        <li>
          <strong>Deferment and forbearance</strong>: no payments are due during the pause and later
          due dates move back. Interest is added to the balance at the end, or forgiven, and the
          payment is recalculated.
        </li>
        <li>
          <strong>Negative amortization</strong>: unpaid interest is added to the balance. The
          payment rises once a year by at most the cap, and resets to the full payment at each
          recast or when the balance reaches the balance cap.
        </li>
        <li>
          <strong>Recasts</strong>: the lump sum is applied with the next payment, the fee is
          recorded, and the payment is recalculated over the remaining term.
        </li>
      </ul>
      <p className={p}>
        Future rates and index values are not known. Results for these loans are estimates of the
        path you enter, and the calculators show a worst case where caps allow one.
      </p>

      <h2 className={h2}>Comparing, refinancing and housing costs</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>
          <strong>Comparisons</strong> run each loan through the same engine as the single-loan
          calculator, so every figure matches what that loan shows on its own. Affordability (the
          payment and cash at closing) is kept apart from the cost of borrowing (interest, fees and
          APR).
        </li>
        <li>
          <strong>Refinancing</strong> starts from the balance and months you have left, not the
          original loan. Break-even is the first month in which your total position (cash paid at
          closing, plus payments made, plus the balance still owed, less any cash received) is no
          worse with the new loan than with the current one. Financed points are sized so that the
          points are paid on the whole new loan.
        </li>
        <li>
          <strong>Mortgage costs</strong>: property tax, insurance and HOA dues are added to each
          payment. PMI is charged while the loan is above 80% of the home&apos;s value; you can ask
          to remove it once your balance reaches 80%, and it ends on its own when the original
          schedule reaches 78% (or at the loan&apos;s midpoint, whichever is first).
        </li>
        <li>
          <strong>Target payoff</strong> finds the smallest extra amount, to the cent, that pays the
          loan off by your date. <strong>Loan term</strong> finds how many payments a given payment
          needs, with the last payment never larger than the others.
        </li>
        <li>
          <strong>Debt payoff</strong> charges each month&apos;s interest, pays every minimum, then
          puts the rest of your budget on one debt at a time: the highest rate first (avalanche) or
          the smallest balance first (snowball). Freed-up minimums roll into the next debt.
        </li>
        <li>
          <strong>Affordability</strong> uses the lower of your front-end limit (housing cost as a
          share of income) and back-end limit (all debt payments as a share of income), including
          tax, insurance, PMI and HOA.
        </li>
      </ul>

      <h2 className={h2}>Accuracy checks on every result</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Interest, principal and fees add up to every payment.</li>
        <li>
          Every beginning balance minus principal equals the ending balance, which carries to the
          next payment.
        </li>
        <li>Cumulative interest and principal equal the running sums.</li>
        <li>The loan ends at exactly $0.00 and total principal repaid equals the amount owed.</li>
        <li>The final payment equals the remaining balance plus its interest.</li>
        <li>Every amount is a whole number of cents.</li>
        <li>
          The payment changes only when the loan says it should, and every rate stays within the
          loan&apos;s caps.
        </li>
      </ul>
      <p className={p}>
        If any check fails, the calculator shows an error instead of numbers. Behind the scenes,
        automated tests compare the engine with an independent reference implementation to the cent
        and run thousands of randomly generated loans through these checks.
      </p>

      <h2 className={h2}>Your privacy</h2>
      <p className={p}>
        There is no account and no server-side calculation. What you type stays on your device. Your
        loan is stored only in the page address, so you can bookmark or share it yourself. Saved
        scenarios and payment trackers are kept in your browser&apos;s own storage on this device
        and are never uploaded; a backup file you download is the only copy outside the browser.
      </p>

      <h2 className={h2}>Payment tracker estimates</h2>
      <p className={p}>
        The tracker keeps two balances apart. The <strong>estimated</strong> balance starts from the
        amount borrowed and subtracts the principal of each payment you enter. Where you leave the
        interest blank, it is estimated with the loan&apos;s own interest method from the previous
        payment date to this one, and the rest of the payment (after fees) is principal. A{' '}
        <strong>lender-confirmed</strong> balance is one you copy from a statement. It is shown as
        entered and compared with the estimate, but never used to calculate it, so a typing mistake
        on one side cannot hide a difference on the other.
      </p>
    </article>
  );
}
