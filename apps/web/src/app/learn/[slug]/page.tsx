import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Demo } from '@/components/learn/Demos';
import { TOPICS, topic } from '@/lib/learn';
import { pageMetadata } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return TOPICS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const t = topic((await params).slug);
  return t
    ? pageMetadata({ path: `/learn/${t.slug}/`, title: t.title, description: t.summary })
    : {};
}

export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const t = topic((await params).slug);
  if (!t) notFound();
  const i = TOPICS.indexOf(t);
  const prev = TOPICS[i - 1];
  const next = TOPICS[i + 1];
  return (
    <article className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-3 text-sm">
        <Link href="/learn/" className="text-primary underline-offset-2 hover:underline">
          Education center
        </Link>
      </nav>
      <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
      <p className="mt-2 text-lg text-muted">{t.summary}</p>
      {t.sections.map((s, k) => (
        <section key={s.heading}>
          <h2 className="mt-8 text-xl font-semibold">{s.heading}</h2>
          {s.paragraphs.map((p) => (
            <p key={p} className="mt-2 leading-relaxed">
              {p}
            </p>
          ))}
          {k === 0 ? <Demo name={t.demo} /> : null}
        </section>
      ))}
      <section className="mt-8" aria-labelledby="related-heading">
        <h2 id="related-heading" className="text-title-3-semibold text-text-primary">
          Try it with your own loan
        </h2>
        <ul className="mt-2 flex flex-wrap gap-4 text-sm">
          {t.related.map((r) => (
            <li key={r.href}>
              <Link
                href={r.href}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                {r.label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/learn/glossary/"
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              Glossary
            </Link>
          </li>
        </ul>
      </section>
      <nav
        aria-label="More guides"
        className="mt-10 flex justify-between gap-4 border-t border-border-button-default pt-4 text-sm"
      >
        {prev ? (
          <Link
            href={`/learn/${prev.slug}/`}
            className="text-primary underline-offset-2 hover:underline"
          >
            ← {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            href={`/learn/${next.slug}/`}
            className="text-right text-primary underline-offset-2 hover:underline"
          >
            {next.title} →
          </Link>
        ) : null}
      </nav>
    </article>
  );
}
