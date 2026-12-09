import { strToU8, zipSync } from 'fflate';
import { toEpochDay, type LoanResult } from '@acp/engine';
import {
  ESTIMATE_NOTICE,
  eventNotes,
  optionalColumns,
  scheduleHeaders,
  comparisonRows,
  detailRows,
  loanTitle,
  methodRows,
  paymentLabel,
  pickComparison,
  timeSavedText,
  type ReportOptions,
} from './common';

/**
 * A small, dependency-light XLSX (Office Open XML) writer: inline strings, numbers with
 * currency and date formats, bold headers, frozen header rows and column widths.
 */
type Style = 'text' | 'bold' | 'money' | 'date' | 'int' | 'title' | 'note';
interface Cell {
  v: string | number;
  s: Style;
}
interface Sheet {
  name: string;
  rows: (Cell | null)[][];
  widths: number[];
  freezeRows?: number;
}

const STYLE_INDEX: Record<Style, number> = {
  text: 0,
  bold: 1,
  money: 2,
  date: 3,
  int: 4,
  title: 5,
  note: 6,
};

const t = (v: string, s: Style = 'text'): Cell => ({ v, s });
const money = (v: string): Cell => ({ v: Number(v), s: 'money' });
const int = (v: number): Cell => ({ v, s: 'int' });
/** A plain number with general formatting (rates keep their three decimals). */
const num = (v: string): Cell => ({ v: Number(v), s: 'text' });
/** Excel stores dates as days since 1899-12-30. */
const date = (iso: string): Cell => ({ v: toEpochDay(iso) + 25569, s: 'date' });

function esc(v: string): string {
  return (
    v
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      // Characters XML 1.0 cannot hold.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  );
}

function colName(i: number): string {
  let n = i + 1;
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function sheetXml(sheet: Sheet): string {
  const rows = sheet.rows
    .map((cells, r) => {
      const xs = cells
        .map((c, ci) => {
          if (!c) return '';
          const ref = `${colName(ci)}${r + 1}`;
          const style = STYLE_INDEX[c.s];
          return typeof c.v === 'number'
            ? `<c r="${ref}" s="${style}"><v>${c.v}</v></c>`
            : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`;
        })
        .join('');
      return `<row r="${r + 1}">${xs}</row>`;
    })
    .join('');
  const pane = sheet.freezeRows
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${sheet.freezeRows}" topLeftCell="A${sheet.freezeRows + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
  const cols = `<cols>${sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}${cols}<sheetData>${rows}</sheetData></worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF006D77"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF6B7280"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

export function writeXlsx(sheets: Sheet[]): Uint8Array {
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
        .map(
          (_, i) =>
            `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        )
        .join('')}</Types>`,
    ),
    '_rels/.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    'xl/workbook.xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets
        .map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join('')}</sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
        .map(
          (_, i) =>
            `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
        )
        .join(
          '',
        )}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    'xl/styles.xml': strToU8(STYLES),
  };
  sheets.forEach((s, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(s));
  });
  // Fixed timestamps keep identical inputs producing identical files.
  return zipSync(files, { level: 6, mtime: new Date('2000-01-01T00:00:00Z') });
}

function scheduleRows(result: LoanResult): Cell[][] {
  const o = optionalColumns(result);
  return result.schedule.map((r) => [
    r.paymentNumber === null ? t(paymentLabel(r)) : int(r.paymentNumber),
    date(r.date),
    money(r.beginningBalance),
    money(r.scheduledPayment),
    money(r.additionalPayment),
    money(r.totalPayment),
    money(r.interest),
    money(r.principal),
    money(r.fees),
    money(r.endingBalance),
    money(r.cumulativeInterest),
    money(r.cumulativePrincipal),
    ...(o.rate ? [num(r.ratePercent)] : []),
    ...(o.unpaid ? [money(r.unpaidInterest)] : []),
    ...(o.notes ? [t(eventNotes(r))] : []),
  ]);
}

const MONEY_LABELS = new Set([
  'Loan amount',
  'Down payment',
  'Amount borrowed',
  'Regular payment',
  'Final payment',
  'Balloon payment',
  'Total interest',
  'Total fees',
  'Extra payments',
  'Total of payments',
  'Total loan cost',
]);

/** Excel workbook: summary, full schedule, extra payments, scenario comparison, assumptions. */
export function buildXlsx(result: LoanResult, options: ReportOptions): Uint8Array {
  const comparison = pickComparison(result, options);
  const summary: Sheet = {
    name: 'Summary',
    widths: [28, 22],
    rows: [
      [t(`Amortization Calculator Pro: ${loanTitle(result)}`, 'title')],
      [t(ESTIMATE_NOTICE, 'note')],
      [t(`Generated ${options.generatedAt}`, 'note')],
      [],
      ...detailRows(result).map(([label, value]) => [
        t(label, 'bold'),
        MONEY_LABELS.has(label)
          ? money(value)
          : /^\d{4}-\d{2}-\d{2}$/.test(value)
            ? date(value)
            : t(value),
      ]),
      [],
      [t('Calculation method', 'bold'), t(result.methodology.label)],
    ],
  };
  const schedule: Sheet = {
    name: 'Amortization',
    widths: [14, 13, 17, 17, 17, 17, 14, 14, 10, 17, 17, 17, 10, 16, 36],
    freezeRows: 1,
    rows: [scheduleHeaders(result).map((h) => t(h, 'bold')), ...scheduleRows(result)],
  };
  const extra: Sheet = {
    name: 'Extra Payments',
    widths: [24, 18, 18, 18],
    rows: comparison
      ? [
          [t('Extra payment comparison', 'title')],
          [
            t('', 'bold'),
            t('Original', 'bold'),
            t('With changes', 'bold'),
            t('Difference', 'bold'),
          ],
          ...comparisonRows(comparison).map(([label, a, b]) => {
            const isMoney = label !== 'Number of payments' && label !== 'Payoff date';
            const cell = (v: string) =>
              isMoney ? money(v) : label === 'Payoff date' ? date(v) : int(Number(v));
            return [
              t(label, 'bold'),
              cell(a),
              cell(b),
              isMoney
                ? money((Number(a) - Number(b)).toFixed(2))
                : label === 'Number of payments'
                  ? int(Number(a) - Number(b))
                  : t(timeSavedText(comparison)),
            ];
          }),
          [t('Interest saved', 'bold'), null, null, money(comparison.interestSaved)],
          [t('Payments eliminated', 'bold'), null, null, int(comparison.paymentsEliminated)],
          [t('Time saved', 'bold'), null, null, t(timeSavedText(comparison))],
          [t('Total extra paid', 'bold'), null, null, money(comparison.totalExtraPayments)],
        ]
      : [[t('No extra payments in this loan.', 'note')]],
  };
  const scenarioList = options.scenarios ?? [
    ...(options.original ? [{ name: 'Original loan', result: options.original }] : []),
    { name: loanTitle(result), result },
  ];
  const scenarios: Sheet = {
    name: 'Scenario Comparison',
    widths: [26, ...scenarioList.map(() => 20)],
    rows: [
      [t('Scenario', 'bold'), ...scenarioList.map((x) => t(x.name, 'bold'))],
      [
        t('Regular payment', 'bold'),
        ...scenarioList.map((x) => money(x.result.summary.regularPayment)),
      ],
      [t('Payment frequency', 'bold'), ...scenarioList.map((x) => t(x.result.input.frequency))],
      [
        t('Number of payments', 'bold'),
        ...scenarioList.map((x) => int(x.result.summary.numberOfPayments)),
      ],
      [t('Payoff date', 'bold'), ...scenarioList.map((x) => date(x.result.summary.payoffDate))],
      [
        t('Total interest', 'bold'),
        ...scenarioList.map((x) => money(x.result.summary.totalInterest)),
      ],
      [
        t('Extra payments', 'bold'),
        ...scenarioList.map((x) => money(x.result.summary.totalExtraPayments)),
      ],
      [
        t('Total loan cost', 'bold'),
        ...scenarioList.map((x) => money(x.result.summary.totalLoanCost)),
      ],
    ],
  };
  const assumptions: Sheet = {
    name: 'Assumptions',
    widths: [120],
    rows: [
      [t('Calculation assumptions', 'title')],
      [t(ESTIMATE_NOTICE, 'note')],
      ...methodRows(result).map((line) => [t(line)]),
    ],
  };
  return writeXlsx([summary, schedule, extra, scenarios, assumptions]);
}
