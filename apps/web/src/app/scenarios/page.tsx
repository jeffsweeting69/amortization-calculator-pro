import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { SavedScenarios } from '@/components/saved/SavedScenarios';

export const metadata: Metadata = pageMetadata({
  path: '/scenarios/',
  title: 'Saved Scenarios',
  description:
    'Loan scenarios saved in your own browser: open, rename, duplicate, compare, back up and restore. No account, nothing uploaded.',
});

export default function ScenariosPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Saved scenarios</h1>
        <p className="mt-2 text-muted">
          {
            'Scenarios you save are kept in this browser on this device, with no account. Open one to pick up where you left off, or compare saved loans side by side.'
          }
        </p>
      </div>
      <SavedScenarios />
    </>
  );
}
