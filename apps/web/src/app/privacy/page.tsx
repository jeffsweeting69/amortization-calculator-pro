import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  path: '/privacy/',
  title: 'Privacy',
  description:
    'What happens to the numbers you enter: calculations run in your browser, nothing is sent to us, and saved data stays on your device.',
});

const h2 = 'mt-8 text-xl font-semibold';
const p = 'mt-2 leading-relaxed';

export default function PrivacyPage() {
  return (
    <article className="max-w-3xl">
      <h1 className="text-2xl font-bold sm:text-3xl">Privacy</h1>
      <p className={p}>
        This site has no accounts, no ads and no sign-up. It was built so that your loan details
        never need to leave your device.
      </p>
      <h2 className={h2}>What you enter</h2>
      <p className={p}>
        Every calculation, chart and download is made in your browser. The numbers you type are not
        sent to us or to anyone else. They are kept in the page address so you can bookmark or share
        a calculation yourself; anyone you share a link with can see the loan in it.
      </p>
      <h2 className={h2}>Saved scenarios and payment trackers</h2>
      <p className={p}>
        If you save a scenario or track payments, the data is stored in your browser&apos;s own
        storage on this device. It is not uploaded. Clearing this site&apos;s data in your browser
        deletes it, and so does “Delete everything stored in this browser” on the Saved scenarios
        page. A backup file you download is yours to keep or delete.
      </p>
      <h2 className={h2}>Cookies, analytics and third parties</h2>
      <p className={p}>
        The site sets no cookies, loads no advertising or tracking scripts, and makes no requests to
        other websites. Fonts and all other files are served from this site.
      </p>
      <h2 className={h2}>The server</h2>
      <p className={p}>
        Like any website, the host that serves these pages (Vercel) may keep standard access logs
        (such as the time of a request and your IP address) for security and operations.
      </p>
      <p className="mt-8 text-sm text-muted">
        Results are estimates for education and planning, not lender data or financial advice. See
        the{' '}
        <Link href="/terms/" className="text-primary underline">
          terms of use
        </Link>
        .
      </p>
    </article>
  );
}
