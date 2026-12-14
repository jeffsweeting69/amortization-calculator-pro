'use client';

import type { LoanResult } from '@acp/engine';
import { useState } from 'react';

type Format = 'pdf' | 'xlsx' | 'csv';

const FORMATS: { format: Format; label: string; detail: string; mime: string }[] = [
  {
    format: 'pdf',
    label: 'PDF report',
    detail: 'Summary, chart, assumptions and the full schedule, ready to print.',
    mime: 'application/pdf',
  },
  {
    format: 'xlsx',
    label: 'Excel workbook',
    detail: 'Summary, schedule, extra payments, comparison and assumptions sheets.',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  {
    format: 'csv',
    label: 'CSV schedule',
    detail: 'The full schedule for any spreadsheet or tool.',
    mime: 'text/csv',
  },
];

function fileBase(result: LoanResult): string {
  const name = result.input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `${name || 'loan'}-amortization`;
}

/**
 * Downloads built entirely in the browser. The report code loads only when a button is pressed,
 * and nothing is uploaded anywhere.
 */
export function ExportPanel({
  result,
  original,
  compact = false,
}: {
  result: LoanResult;
  original?: LoanResult | null;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState<Format | null>(null);
  const [message, setMessage] = useState('');

  const download = async (f: (typeof FORMATS)[number]) => {
    setBusy(f.format);
    setMessage(`Preparing your ${f.label}…`);
    try {
      const reports = await import('@acp/reports');
      const options = { generatedAt: new Date().toISOString(), ...(original ? { original } : {}) };
      const data: BlobPart =
        f.format === 'pdf'
          ? ((await reports.buildPdf(result, options)) as Uint8Array<ArrayBuffer>)
          : f.format === 'xlsx'
            ? (reports.buildXlsx(result, options) as Uint8Array<ArrayBuffer>)
            : `﻿${reports.buildCsv(result, options)}`;
      const url = URL.createObjectURL(new Blob([data], { type: f.mime }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileBase(result)}.${f.format}`;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      setMessage(`Your ${f.label} is downloading.`);
    } catch {
      setMessage(`Sorry, the ${f.label} could not be created. Please try again.`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section
      className="no-print rounded-3xl border border-border-button-default bg-background-primary-default p-5"
      aria-labelledby="export-heading"
    >
      <h2 id="export-heading" className="text-title-3-semibold text-text-primary">
        Download your results
      </h2>
      {!compact ? (
        <p className="mt-1 text-sm text-muted">
          Files are created on this device. Nothing is uploaded, and no account is needed.
        </p>
      ) : null}
      <div className={`mt-3 grid gap-3 ${compact ? 'sm:grid-cols-3' : ''}`}>
        {FORMATS.map((f) => (
          <button
            key={f.format}
            type="button"
            disabled={busy !== null}
            onClick={() => void download(f)}
            data-testid={`export-${f.format}`}
            className="rounded-2xl border border-border-button-default p-3 text-left text-sm hover:border-primary hover:bg-primary/5 disabled:opacity-60"
          >
            <span className="font-medium text-primary">
              {busy === f.format ? 'Preparing…' : `Download ${f.label}`}
            </span>
            {!compact ? <span className="mt-0.5 block text-xs text-muted">{f.detail}</span> : null}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted" role="status" aria-live="polite">
        {message}
      </p>
    </section>
  );
}
