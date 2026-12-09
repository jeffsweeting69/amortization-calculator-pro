import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import Link from 'next/link';
import { Glossary } from '@/components/learn/Glossary';

export const metadata: Metadata = pageMetadata({
  path: '/learn/glossary/',
  title: 'Financial Glossary',
  description: 'Plain-English definitions of loan and mortgage terms, from amortization to 30/360.',
});

export default function GlossaryPage() {
  return (
    <div className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-3 text-sm">
        <Link href="/learn/" className="text-primary underline-offset-2 hover:underline">
          Education center
        </Link>
      </nav>
      <h1 className="text-2xl font-bold sm:text-3xl">Financial glossary</h1>
      <p className="mt-2 mb-6 text-muted">
        Loan terms in plain English, with links to guides and calculators.
      </p>
      <Glossary />
    </div>
  );
}
