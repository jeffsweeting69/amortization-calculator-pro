import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import Link from 'next/link';
import { TOPICS } from '@/lib/learn';

export const metadata: Metadata = pageMetadata({
  path: '/learn/',
  title: 'Education Center',
  description:
    'Plain-English guides to amortization, interest, APR, extra payments, refinancing and more, each with an interactive example. Free, no registration.',
});

export default function LearnPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Education center</h1>
        <p className="mt-2 text-muted">
          {
            'Short guides to how loans work. Each one has an interactive example that uses the same calculation engine as our calculators, so you can try your own numbers.'
          }
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Guides">
        {TOPICS.map((t) => (
          <li key={t.slug} className="rounded-3xl border border-border-button-default bg-background-primary-default p-5">
            <h2 className="text-title-3-semibold text-text-primary">
              <Link
                href={`/learn/${t.slug}/`}
                className="text-primary underline-offset-2 hover:underline"
              >
                {t.title}
              </Link>
            </h2>
            <p className="mt-1 text-sm text-muted">{t.summary}</p>
          </li>
        ))}
      </ul>
      <section className="mt-8 flex flex-wrap gap-6 text-sm" aria-label="More">
        <Link
          href="/learn/glossary/"
          className="font-medium text-primary underline-offset-2 hover:underline"
        >
          Financial glossary
        </Link>
        <Link href="/help/" className="font-medium text-primary underline-offset-2 hover:underline">
          Help and tutorials
        </Link>
        <Link
          href="/methodology/"
          className="font-medium text-primary underline-offset-2 hover:underline"
        >
          How we calculate
        </Link>
      </section>
    </>
  );
}
