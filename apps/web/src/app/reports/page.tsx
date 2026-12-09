import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export const metadata: Metadata = pageMetadata({
  path: '/reports/',
  title: 'Loan Reports and Downloads',
  description:
    'Download a free PDF loan report, an Excel workbook or a CSV amortization schedule. Created on your device; nothing is uploaded.',
});

export default function ReportsPage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Reports and downloads</h1>
        <p className="mt-2 text-muted">
          Set up your loan, then download a PDF report, an Excel workbook or a CSV schedule. Files
          are created on this device and nothing is uploaded.
        </p>
      </div>
      <LoanCalculator variant="reports" />
    </>
  );
}
