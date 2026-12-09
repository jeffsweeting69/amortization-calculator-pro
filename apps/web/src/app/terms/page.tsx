import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  path: '/terms/',
  title: 'Terms of use',
  description:
    'The terms for using this free loan calculator site: results are estimates for education, not financial advice or a loan offer.',
});

const h2 = 'mt-8 text-xl font-semibold';
const p = 'mt-2 leading-relaxed';
const a = 'text-primary underline';

export default function TermsPage() {
  return (
    <article className="max-w-3xl">
      <h1 className="text-2xl font-bold sm:text-3xl">Terms of use</h1>
      <p className="mt-2 text-sm text-muted">Last updated December 9, 2026.</p>
      <p className={p}>
        By using this site you agree to these terms. If you do not agree, please do not use the
        site.
      </p>

      <h2 className={h2}>A free tool for education and planning</h2>
      <p className={p}>
        The calculators, schedules, charts, exports and guides on this site are free to use, with no
        account. They are for general education and planning about loans in the United States.
      </p>

      <h2 className={h2}>Estimates, not advice or an offer</h2>
      <p className={p}>
        Every result is an estimate from the numbers you enter and the methods described on the{' '}
        <Link href="/methodology/" className={a}>
          methodology page
        </Link>
        . Your lender&apos;s figures may differ because of its rounding, payment dates, fees,
        escrow, rate changes or other loan terms. Nothing on this site is financial, legal, tax or
        investment advice, a loan offer, a rate quote, or a recommendation to borrow, refinance or
        prepay. Check figures with your lender and talk to a qualified professional before making a
        financial decision.
      </p>

      <h2 className={h2}>No warranty</h2>
      <p className={p}>
        We work hard to make the calculations accurate and test them against an independent
        reference, but the site is provided &quot;as is&quot; and &quot;as available&quot;, without
        warranties of any kind, express or implied, including accuracy, completeness, fitness for a
        particular purpose and uninterrupted availability. Features may change or be removed at any
        time.
      </p>

      <h2 className={h2}>Limitation of liability</h2>
      <p className={p}>
        To the fullest extent the law allows, the site&apos;s owner is not liable for any loss or
        damage arising from your use of the site or reliance on its results, including financial
        decisions you make. Some places do not allow certain limits on liability, so some of this
        section may not apply to you.
      </p>

      <h2 className={h2}>Your data</h2>
      <p className={p}>
        Calculations run in your browser, and anything you save stays on your device. You are
        responsible for keeping backups of saved scenarios and trackers you want to keep, and for
        what you put in links you share. See the{' '}
        <Link href="/privacy/" className={a}>
          privacy page
        </Link>
        .
      </p>

      <h2 className={h2}>Acceptable use</h2>
      <p className={p}>
        Please do not try to disrupt the site, overload it with automated requests, or present its
        results as quotes or advice from a lender or from us. You may share links to the site and
        use the reports you download for your own purposes.
      </p>

      <h2 className={h2}>Content</h2>
      <p className={p}>
        The site&apos;s design, text and code belong to its owner. Lender and product names, where
        mentioned, belong to their owners and do not imply any endorsement.
      </p>

      <h2 className={h2}>Changes to these terms</h2>
      <p className={p}>
        We may update these terms. The date at the top shows the latest version, and continuing to
        use the site means you accept the current terms.
      </p>
    </article>
  );
}
