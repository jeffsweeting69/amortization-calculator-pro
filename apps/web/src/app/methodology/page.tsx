import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'How we calculate',
  description:
    'The interest methods, day counts, rounding rules, APR method and accuracy checks behind every result.',
};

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
      </ul>
      <p className={p}>
        If any check fails, the calculator shows an error instead of numbers. Behind the scenes,
        automated tests compare the engine with an independent reference implementation to the cent
        and run thousands of randomly generated loans through these checks.
      </p>

      <h2 className={h2}>Your privacy</h2>
      <p className={p}>
        There is no account and no server-side calculation. What you type stays on your device. Your
        loan is stored only in the page address, so you can bookmark or share it yourself.
      </p>
    </article>
  );
}
