import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import Link from 'next/link';

export const metadata: Metadata = pageMetadata({
  path: '/help/',
  title: 'Help & Tutorials',
  description:
    'How to use the calculators, share and save scenarios, track payments, export reports and keep a backup.',
});

const a = 'font-medium text-primary underline-offset-2 hover:underline';

const TUTORIALS: { id: string; title: string; steps: React.ReactNode[] }[] = [
  {
    id: 'calculate',
    title: 'Calculate a loan',
    steps: [
      <>
        Open the{' '}
        <Link href="/loan-calculator/" className={a}>
          loan calculator
        </Link>{' '}
        and enter the amount, rate and term. Results update as you type.
      </>,
      'Set the start date, payment frequency and fees in the same form, and open “Interest method and rounding” to match your loan documents.',
      'Every result lists the method and assumptions used, and an accuracy check that must pass before numbers are shown.',
    ],
  },
  {
    id: 'share',
    title: 'Share or bookmark a calculation',
    steps: [
      'The page address holds everything you entered. Bookmark it, or copy it to share; nothing is stored on a server.',
      'Moving between the loan calculator, schedule, extra payments and reports keeps the same loan.',
    ],
  },
  {
    id: 'save',
    title: 'Save and compare scenarios',
    steps: [
      'Use “Save this scenario” at the top of any calculator and give it a name.',
      <>
        Open{' '}
        <Link href="/scenarios/" className={a}>
          Saved scenarios
        </Link>{' '}
        to reopen, rename, duplicate or delete them, or tick two to four loans to compare.
      </>,
      'Saved data stays in this browser on this device. Clearing site data removes it, so download a backup file now and then.',
    ],
  },
  {
    id: 'track',
    title: 'Track your actual payments',
    steps: [
      <>
        On a loan calculator choose “Track payments on this loan”, or open the{' '}
        <Link href="/tracker/" className={a}>
          payment tracker
        </Link>
        .
      </>,
      'Add payments as your lender recorded them. Leave the principal and interest blank to have them estimated.',
      'Copy the balance from a statement into “Lender-confirmed balance”. It is shown next to our estimate, never mixed into it.',
    ],
  },
  {
    id: 'export',
    title: 'Print or download',
    steps: [
      <>
        Open{' '}
        <Link href="/reports/" className={a}>
          Reports & downloads
        </Link>{' '}
        for a PDF report, an Excel workbook or CSV files of the full schedule.
      </>,
      'Files are created in your browser; nothing is uploaded.',
    ],
  },
  {
    id: 'backup',
    title: 'Move your data to another device',
    steps: [
      'On Saved scenarios, choose “Download a backup file”. It holds your scenarios and payment trackers.',
      'On the other device, choose “Import a backup file”. Items you already have are kept unless the file has a newer copy.',
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold sm:text-3xl">Help and tutorials</h1>
      <p className="mt-2 text-muted">
        Everything here is free with no account. Your loan details stay in your browser.
      </p>
      <nav aria-label="Tutorials" className="mt-4">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {TUTORIALS.map((t) => (
            <li key={t.id}>
              <a href={`#${t.id}`} className={a}>
                {t.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {TUTORIALS.map((t) => (
        <section key={t.id} id={t.id} aria-labelledby={`${t.id}-h`} className="scroll-mt-4">
          <h2 id={`${t.id}-h`} className="mt-8 text-xl font-semibold">
            {t.title}
          </h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 leading-relaxed">
            {t.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </section>
      ))}
      <p className="mt-8 text-sm">
        New to loans? Start with the{' '}
        <Link href="/learn/" className={a}>
          education center
        </Link>{' '}
        and the{' '}
        <Link href="/learn/glossary/" className={a}>
          glossary
        </Link>
        .
      </p>
    </div>
  );
}
