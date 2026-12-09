import { calculateLoan, d, type LoanResult } from '@acp/engine';
import { strFromU8, unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { buildCsv, buildPdf, buildXlsx, csvField } from '../src';

function calc(raw: Record<string, unknown>): LoanResult {
  const r = calculateLoan(raw);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.result;
}

const base = {
  name: 'Main St, "home"',
  loanAmount: '200000',
  annualRatePercent: '6',
  termMonths: 360,
  startDate: '2026-01-01',
  firstPaymentDate: '2026-02-01',
};
const plain = calc(base);
const extra = calc({
  ...base,
  recurringExtras: [{ amount: '100', startDate: '2026-02-01' }],
  oneTimeExtras: [{ date: '2028-01-01', amount: '5000' }],
});
const opts = { generatedAt: '2026-12-09T10:00:00Z' };

/** Parses the CSV table that follows the metadata block. */
function parseCsv(text: string): string[][] {
  const table = text.split('\r\n\r\n')[1]!;
  const rows: string[][] = [];
  for (const line of table.trim().split('\r\n')) {
    const cells: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (q) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') {
        cells.push(cur);
        cur = '';
      } else cur += ch;
    }
    cells.push(cur);
    rows.push(cells);
  }
  return rows;
}

describe('CSV', () => {
  const csv = buildCsv(extra, opts);
  const rows = parseCsv(csv);

  it('identifies the method and that figures are estimates', () => {
    const head = csv.split('\r\n').slice(0, 3).join('\n');
    expect(head).toMatch(/Method: Standard fixed-rate amortization/);
    expect(head).toMatch(/Modeled estimate, not lender data/);
    expect(head).toMatch(/Generated 2026-12-09T10:00:00Z/);
  });

  it('has every schedule row and the required columns', () => {
    expect(rows[0]).toEqual(
      expect.arrayContaining([
        'Payment number',
        'Payment date',
        'Beginning balance',
        'Principal',
        'Interest',
        'Fees',
        'Total payment',
        'Ending balance',
      ]),
    );
    expect(rows.length - 1).toBe(extra.schedule.length);
  });

  it('totals match the on-screen summary', () => {
    const col = (name: string) => rows[0]!.indexOf(name);
    const total = rows.slice(1).reduce((acc, r) => acc.plus(r[col('Total payment')]!), d(0));
    const interest = rows.slice(1).reduce((acc, r) => acc.plus(r[col('Interest')]!), d(0));
    expect(total.toFixed(2)).toBe(extra.summary.totalPayments);
    expect(interest.toFixed(2)).toBe(extra.summary.totalInterest);
    expect(rows.at(-1)![col('Ending balance')]).toBe('0.00');
  });

  it('escapes quotes and neutralizes formulas', () => {
    expect(csvField('a "b", c')).toBe('"a ""b"", c"');
    expect(csvField('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvField('-12.50')).toBe('-12.50');
    const fields = buildCsv(calc({ ...base, name: '=cmd()' }), opts).split(/\r\n|,/);
    expect(fields.some((f) => /^"?[=+@]/.test(f))).toBe(false);
  });
});

describe('Excel', () => {
  const files = unzipSync(buildXlsx(extra, { ...opts, original: plain }));
  const xml = (name: string) => strFromU8(files[name]!);

  it('has the five required worksheets', () => {
    const names = [...xml('xl/workbook.xml').matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
    expect(names).toEqual([
      'Summary',
      'Amortization',
      'Extra Payments',
      'Scenario Comparison',
      'Assumptions',
    ]);
  });

  it('has the complete schedule with numeric cells that sum to the totals', () => {
    const sheet = xml('xl/worksheets/sheet2.xml');
    const rows = [...sheet.matchAll(/<row r="(\d+)">/g)];
    expect(rows.length - 1).toBe(extra.schedule.length);
    const totals = [...sheet.matchAll(/<c r="F(\d+)" s="2"><v>([^<]+)<\/v>/g)].reduce(
      (acc, m) => acc.plus(m[2]!),
      d(0),
    );
    expect(totals.toFixed(2)).toBe(extra.summary.totalPayments);
  });

  it('states the method and the estimate notice', () => {
    expect(xml('xl/worksheets/sheet5.xml')).toContain('Standard fixed-rate amortization');
    expect(xml('xl/worksheets/sheet1.xml')).toContain('Modeled estimate, not lender data');
    expect(xml('xl/worksheets/sheet3.xml')).toContain('Interest saved');
  });

  it('is byte-for-byte reproducible', () => {
    expect(buildXlsx(extra, opts)).toEqual(buildXlsx(extra, opts));
  });

  it('escapes XML in names', () => {
    expect(xml('xl/worksheets/sheet1.xml')).toContain('Main St, &quot;home&quot;');
  });
});

describe('PDF', () => {
  it('builds a multi-page report covering the full schedule', async () => {
    const bytes = await buildPdf(extra, { ...opts, original: plain });
    const doc = await PDFDocument.load(bytes);
    // 1 summary page plus about 60 rows per page for 300+ rows.
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(6);
    expect(doc.getTitle()).toContain('Main St');
  });

  it('handles a short loan on few pages', async () => {
    const doc = await PDFDocument.load(await buildPdf(calc({ ...base, termMonths: 12 }), opts));
    expect(doc.getPageCount()).toBeLessThanOrEqual(2);
  });
});

describe('advanced loans in exports', () => {
  const arm = calc({
    ...base,
    annualRatePercent: '5.75',
    arm: {
      initialFixedMonths: 60,
      adjustEveryMonths: 12,
      indexPercent: '4.25',
      marginPercent: '2.75',
    },
  });
  const daily = calc({
    ...base,
    accrualMethod: 'daily-simple',
    paymentDateChanges: [{ paymentNumber: 1, date: '2026-02-25' }],
  });

  it('adds rate and notes columns only when the loan uses them', () => {
    const plainCsv = parseCsv(buildCsv(plain, opts));
    expect(plainCsv[0]).not.toContain('Rate (%)');
    const rows = parseCsv(buildCsv(arm, opts));
    expect(rows[0]!.slice(-2)).toEqual(['Rate (%)', 'Notes']);
    const change = rows.find((r) => r.at(-1) === 'rate change')!;
    expect(change[0]).toBe('61');
    expect(change.at(-2)).toBe('7.000');
  });

  it('carries unpaid interest for daily simple interest', () => {
    const rows = parseCsv(buildCsv(daily, opts));
    const col = rows[0]!.indexOf('Unpaid interest');
    expect(col).toBeGreaterThan(0);
    expect(Number(rows[1]![col])).toBeGreaterThan(0);
  });

  it('puts the same columns in the workbook and builds the PDF', async () => {
    const files = unzipSync(buildXlsx(arm, opts));
    const sheet = strFromU8(files['xl/worksheets/sheet2.xml']!);
    expect(sheet).toContain('Rate (%)');
    expect(sheet).toContain('rate change');
    const pdf = await PDFDocument.load(await buildPdf(arm, opts));
    expect(pdf.getPageCount()).toBeGreaterThan(5);
  });
});
