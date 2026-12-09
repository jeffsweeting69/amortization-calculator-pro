import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { EVENT_TEXT, type LoanResult } from '@acp/engine';
import {
  ESTIMATE_NOTICE,
  comparisonRows,
  detailRows,
  loanTitle,
  methodRows,
  optionalColumns,
  paymentLabel,
  pickComparison,
  timeSavedText,
  type ReportOptions,
} from './common';

const PAGE = { w: 612, h: 792 }; // US Letter
const M = 48;
const PRIMARY = rgb(0, 0x6d / 255, 0x77 / 255);
const SECONDARY = rgb(0, 0xa8 / 255, 0x96 / 255);
const INK = rgb(0x1f / 255, 0x29 / 255, 0x37 / 255);
const MUTED = rgb(0x6b / 255, 0x72 / 255, 0x80 / 255);
const RULE = rgb(0.9, 0.91, 0.92);
const WARN = rgb(0.85, 0.6, 0.1);

/** Standard PDF fonts cover WinAnsi only; map the few other characters we use. */
function safe(text: string): string {
  return text
    .replace(/[−–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/×/g, 'x')
    .replace(/[^\x20-\x7e -ÿ]/g, '?');
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const fmtMoney = (v: string) => usd.format(Number(v));

class Writer {
  page!: PDFPage;
  y = 0;
  pageNo = 0;
  constructor(
    readonly doc: PDFDocument,
    readonly font: PDFFont,
    readonly bold: PDFFont,
    readonly footer: string,
  ) {
    this.newPage();
  }

  newPage() {
    this.page = this.doc.addPage([PAGE.w, PAGE.h]);
    this.pageNo++;
    this.y = PAGE.h - M;
    this.page.drawText(safe(this.footer), {
      x: M,
      y: 24,
      size: 7.5,
      font: this.font,
      color: MUTED,
    });
    this.page.drawText(`Page ${this.pageNo}`, {
      x: PAGE.w - M - 30,
      y: 24,
      size: 7.5,
      font: this.font,
      color: MUTED,
    });
  }

  ensure(space: number) {
    if (this.y - space < M) this.newPage();
  }

  text(
    s: string,
    opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; x?: number } = {},
  ) {
    const size = opts.size ?? 9.5;
    this.ensure(size + 4);
    this.page.drawText(safe(s), {
      x: opts.x ?? M,
      y: this.y - size,
      size,
      font: opts.bold ? this.bold : this.font,
      color: opts.color ?? INK,
    });
    this.y -= size + 4;
  }

  wrapped(
    s: string,
    opts: { size?: number; color?: ReturnType<typeof rgb>; indent?: number } = {},
  ) {
    const size = opts.size ?? 9;
    const width = PAGE.w - 2 * M - (opts.indent ?? 0);
    const words = safe(s).split(/\s+/);
    let line = '';
    const flush = () => {
      if (!line) return;
      this.text(line, { size, color: opts.color, x: M + (opts.indent ?? 0) });
      line = '';
    };
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (this.font.widthOfTextAtSize(next, size) > width) {
        flush();
        line = w;
      } else line = next;
    }
    flush();
  }

  heading(s: string) {
    this.ensure(40);
    this.y -= 10;
    this.text(s, { size: 13, bold: true, color: PRIMARY });
    this.page.drawLine({
      start: { x: M, y: this.y },
      end: { x: PAGE.w - M, y: this.y },
      thickness: 0.75,
      color: RULE,
    });
    this.y -= 6;
  }
}

function drawChart(w: Writer, result: LoanResult, original?: LoanResult) {
  const height = 170;
  w.ensure(height + 40);
  const x0 = M + 46;
  const x1 = PAGE.w - M;
  const yTop = w.y - 8;
  const y0 = yTop - height;
  const page = w.page;
  const series = (r: LoanResult) => [
    {
      date: r.input.startDate,
      balance: Number(r.schedule[0]?.beginningBalance ?? 0),
      cumInterest: 0,
    },
    ...r.schedule.map((row) => ({
      date: row.date,
      balance: Number(row.endingBalance),
      cumInterest: Number(row.cumulativeInterest),
    })),
  ];
  const main = series(result);
  const orig = original ? series(original) : undefined;
  const all = [...main, ...(orig ?? [])];
  const t = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
  const tMin = Math.min(...all.map((p) => t(p.date)));
  const tMax = Math.max(...all.map((p) => t(p.date)));
  const vMax = Math.max(...all.map((p) => Math.max(p.balance, p.cumInterest)), 1);
  const X = (iso: string) => x0 + ((t(iso) - tMin) / Math.max(1, tMax - tMin)) * (x1 - x0);
  const Y = (v: number) => y0 + (v / vMax) * height;

  for (let i = 0; i <= 4; i++) {
    const v = (vMax * i) / 4;
    page.drawLine({
      start: { x: x0, y: Y(v) },
      end: { x: x1, y: Y(v) },
      thickness: 0.4,
      color: RULE,
    });
    page.drawText(usd.format(Math.round(v)).replace('.00', ''), {
      x: M - 2,
      y: Y(v) - 3,
      size: 6.5,
      font: w.font,
      color: MUTED,
    });
  }
  const y0Year = new Date(tMin).getUTCFullYear();
  const y1Year = new Date(tMax).getUTCFullYear();
  const step = Math.max(1, Math.ceil((y1Year - y0Year) / 8));
  for (let yr = y0Year; yr <= y1Year; yr += step) {
    const iso = `${yr}-01-01`;
    if (t(iso) < tMin) continue;
    page.drawText(String(yr), { x: X(iso) - 9, y: y0 - 11, size: 6.5, font: w.font, color: MUTED });
  }
  const line = (
    pts: { date: string; v: number }[],
    color: ReturnType<typeof rgb>,
    dash?: number[],
  ) => {
    const stride = Math.max(1, Math.floor(pts.length / 240));
    for (let i = stride; i < pts.length; i += stride) {
      const a = pts[i - stride]!;
      const b = pts[i]!;
      page.drawLine({
        start: { x: X(a.date), y: Y(a.v) },
        end: { x: X(b.date), y: Y(b.v) },
        thickness: 1.4,
        color,
        dashArray: dash,
      });
    }
    const lastA = pts[pts.length - 1 - ((pts.length - 1) % stride)]!;
    const lastB = pts.at(-1)!;
    if (lastA !== lastB)
      page.drawLine({
        start: { x: X(lastA.date), y: Y(lastA.v) },
        end: { x: X(lastB.date), y: Y(lastB.v) },
        thickness: 1.4,
        color,
        dashArray: dash,
      });
  };
  if (orig)
    line(
      orig.map((p) => ({ date: p.date, v: p.balance })),
      MUTED,
      [3, 2],
    );
  line(
    main.map((p) => ({ date: p.date, v: p.balance })),
    PRIMARY,
  );
  line(
    main.map((p) => ({ date: p.date, v: p.cumInterest })),
    WARN,
  );

  const legend: [string, ReturnType<typeof rgb>][] = [
    ['Remaining balance', PRIMARY],
    ['Cumulative interest', WARN],
    ...(orig
      ? ([['Original balance (no changes)', MUTED]] as [string, ReturnType<typeof rgb>][])
      : []),
  ];
  let lx = x0;
  for (const [label, color] of legend) {
    page.drawRectangle({ x: lx, y: y0 - 26, width: 8, height: 8, color });
    page.drawText(label, { x: lx + 11, y: y0 - 25, size: 7.5, font: w.font, color: INK });
    lx += w.font.widthOfTextAtSize(label, 7.5) + 26;
  }
  w.y = y0 - 36;
}

const COLS: {
  h: string;
  w: number;
  get: (r: LoanResult['schedule'][number]) => string;
  left?: boolean;
}[] = [
  { h: 'No.', w: 30, get: paymentLabel, left: true },
  { h: 'Date', w: 50, get: (r) => r.date, left: true },
  { h: 'Beginning', w: 62, get: (r) => fmtMoney(r.beginningBalance) },
  { h: 'Payment', w: 52, get: (r) => fmtMoney(r.scheduledPayment) },
  { h: 'Extra', w: 48, get: (r) => fmtMoney(r.additionalPayment) },
  { h: 'Interest', w: 52, get: (r) => fmtMoney(r.interest) },
  { h: 'Principal', w: 56, get: (r) => fmtMoney(r.principal) },
  { h: 'Fees', w: 34, get: (r) => fmtMoney(r.fees) },
  { h: 'Ending', w: 62, get: (r) => fmtMoney(r.endingBalance) },
  { h: 'Cum. interest', w: 70, get: (r) => fmtMoney(r.cumulativeInterest) },
];

/** Plain loans keep the classic columns; changing rates and unpaid interest take the place of
 * cumulative interest and extra payments when the loan uses them. */
function colsFor(result: LoanResult): typeof COLS {
  const o = optionalColumns(result);
  const extras = result.schedule.some((r) => Number(r.additionalPayment) > 0);
  return COLS.flatMap((c) => {
    if (c.h === 'Cum. interest' && o.rate)
      return [
        {
          h: 'Rate',
          w: 70,
          get: (r: LoanResult['schedule'][number]) => `${Number(r.ratePercent).toFixed(3)}%`,
        },
      ];
    if (c.h === 'Extra' && o.unpaid && !extras)
      return [
        {
          h: 'Unpaid int.',
          w: 48,
          get: (r: LoanResult['schedule'][number]) => fmtMoney(r.unpaidInterest),
        },
      ];
    return [c];
  });
}

function drawSchedule(w: Writer, result: LoanResult) {
  const COLS = colsFor(result);
  const size = 7;
  const rowH = 10.5;
  const drawHeader = () => {
    let x = M;
    for (const c of COLS) {
      const tw = w.bold.widthOfTextAtSize(c.h, size);
      w.page.drawText(c.h, {
        x: c.left ? x : x + c.w - tw - 3,
        y: w.y - size,
        size,
        font: w.bold,
        color: MUTED,
      });
      x += c.w;
    }
    w.y -= rowH + 2;
    w.page.drawLine({
      start: { x: M, y: w.y + 3 },
      end: { x: PAGE.w - M, y: w.y + 3 },
      thickness: 0.5,
      color: RULE,
    });
  };
  w.ensure(rowH * 3);
  drawHeader();
  for (const r of result.schedule) {
    if (w.y - rowH < M) {
      w.newPage();
      drawHeader();
    }
    const highlight = r.isFinal || Number(r.additionalPayment) > 0;
    if (highlight) {
      w.page.drawRectangle({
        x: M,
        y: w.y - rowH + 2,
        width: PAGE.w - 2 * M,
        height: rowH,
        color: r.isFinal ? rgb(0.9, 0.97, 0.96) : rgb(1, 0.97, 0.88),
      });
    }
    let x = M;
    for (const c of COLS) {
      const v = safe(c.get(r));
      const tw = w.font.widthOfTextAtSize(v, size);
      w.page.drawText(v, {
        x: c.left ? x : x + c.w - tw - 3,
        y: w.y - size,
        size,
        font: r.isFinal ? w.bold : w.font,
        color: INK,
      });
      x += c.w;
    }
    w.y -= rowH;
  }
}

/** PDF report: details, assumptions, summary, chart, extra-payment comparison and the full schedule. */
export async function buildPdf(result: LoanResult, options: ReportOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Amortization report: ${safe(loanTitle(result))}`);
  doc.setProducer('Amortization Calculator Pro');
  doc.setCreator('Amortization Calculator Pro');
  const fixed = new Date(options.generatedAt);
  doc.setCreationDate(fixed);
  doc.setModificationDate(fixed);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(doc, font, bold, `Amortization Calculator Pro. ${ESTIMATE_NOTICE}`);

  w.text('Amortization Calculator Pro', { size: 10, bold: true, color: SECONDARY });
  w.text(`Loan report: ${loanTitle(result)}`, { size: 18, bold: true, color: PRIMARY });
  w.text(`Report generated ${options.generatedAt}`, { size: 8.5, color: MUTED });
  w.wrapped(ESTIMATE_NOTICE, { size: 8.5, color: MUTED });

  w.heading('Loan details and payment summary');
  const details = detailRows(result);
  const moneyish = /^-?\d+\.\d{2}$/;
  const half = Math.ceil(details.length / 2);
  const startY = w.y;
  details.forEach(([label, value], i) => {
    const col = i < half ? 0 : 1;
    const row = i < half ? i : i - half;
    const x = M + col * ((PAGE.w - 2 * M) / 2);
    const y = startY - row * 14;
    const shown = moneyish.test(value) && !/rate|APR/i.test(label) ? fmtMoney(value) : value;
    w.page.drawText(safe(label), { x, y: y - 9, size: 8.5, font, color: MUTED });
    w.page.drawText(safe(shown), { x: x + 118, y: y - 9, size: 8.5, font: bold, color: INK });
  });
  w.y = startY - half * 14 - 4;

  const comparison = pickComparison(result, options);
  w.heading('Balance and interest over time');
  drawChart(w, result, options.original);

  if (comparison) {
    w.heading('Extra payment comparison');
    const cols = [M, M + 150, M + 280, M + 410];
    w.ensure(14 * 9);
    ['', 'Original', 'With changes', 'Difference'].forEach((h, i) =>
      w.page.drawText(h, { x: cols[i]!, y: w.y - 9, size: 8.5, font: bold, color: MUTED }),
    );
    w.y -= 14;
    for (const [label, a, b] of comparisonRows(comparison)) {
      const isMoney = label !== 'Number of payments' && label !== 'Payoff date';
      const diff =
        label === 'Payoff date'
          ? timeSavedText(comparison)
          : isMoney
            ? fmtMoney((Number(a) - Number(b)).toFixed(2))
            : String(Number(a) - Number(b));
      [label, isMoney ? fmtMoney(a) : a, isMoney ? fmtMoney(b) : b, diff].forEach((v, i) =>
        w.page.drawText(safe(v), {
          x: cols[i]!,
          y: w.y - 9,
          size: 8.5,
          font: i === 0 ? bold : font,
          color: INK,
        }),
      );
      w.y -= 14;
    }
    w.text(
      `Interest saved ${fmtMoney(comparison.interestSaved)}; ${comparison.paymentsEliminated} payments eliminated; time saved ${timeSavedText(comparison)}; extra paid ${fmtMoney(comparison.totalExtraPayments)}.`,
      { size: 8.5, bold: true },
    );
  }

  if (result.summary.paymentChanges.length > 1) {
    w.heading('When the payment changes');
    for (const c of result.summary.paymentChanges)
      w.text(
        `From payment ${c.paymentNumber} (${c.date}): ${fmtMoney(c.payment)} at ${Number(c.ratePercent).toFixed(3)}%${c.events.length ? ` - ${c.events.map((e) => EVENT_TEXT[e]).join('; ')}` : ''}`,
        { size: 8.5 },
      );
  }

  w.heading('Calculation method and assumptions');
  for (const line of methodRows(result)) w.wrapped(`- ${line}`, { size: 8.5 });

  w.heading(`Full amortization schedule (${result.schedule.length} rows)`);
  drawSchedule(w, result);

  return doc.save({ useObjectStreams: false });
}
