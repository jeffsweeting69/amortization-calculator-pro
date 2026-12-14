import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Landing } from '@/lib/seo';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { JsonLd } from './JsonLd';

const a = 'font-medium text-primary underline-offset-2 hover:underline';

export function structuredData(l: Landing) {
  const url = SITE_URL ? `${SITE_URL}${l.path}` : undefined;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: l.h1.charAt(0).toUpperCase() + l.h1.slice(1),
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Any (runs in the browser)',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: l.description,
      publisher: { '@type': 'Organization', name: SITE_NAME },
      ...(url ? { url } : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: l.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];
}

/** A search landing page: heading, a working calculator, then guidance and FAQs that are visible on the page. */
export function LandingPage({ landing: l, children }: { landing: Landing; children: ReactNode }) {
  return (
    <>
      <JsonLd data={structuredData(l)} />
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">{l.h1}</h1>
        <p className="mt-2 text-muted">{l.intro}</p>
      </div>
      {children}
      <article
        className="mt-10 max-w-3xl"
        aria-labelledby="guide-heading"
        data-testid="landing-guide"
      >
        <h2 id="guide-heading" className="sr-only">
          About this calculator
        </h2>
        {l.sections.map((s) => (
          <section key={s.heading}>
            <h3 className="mt-6 text-lg font-semibold">{s.heading}</h3>
            {s.paragraphs.map((p) => (
              <p key={p} className="mt-2 leading-relaxed">
                {p}
              </p>
            ))}
          </section>
        ))}
        <section aria-labelledby="faq-heading" data-testid="landing-faq">
          <h3 id="faq-heading" className="mt-8 text-lg font-semibold">
            Common questions
          </h3>
          <div className="mt-2 flex flex-col divide-y divide-border">
            {l.faqs.map((f) => (
              <details key={f.q} className="py-3">
                <summary className="cursor-pointer font-medium">{f.q}</summary>
                <p className="mt-2 leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
        <nav aria-label="Related" className="mt-8">
          <h3 className="text-title-3-semibold text-text-primary">Related</h3>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {l.related.map((r) => (
              <li key={r.href}>
                <Link href={r.href} className={a}>
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </article>
    </>
  );
}
