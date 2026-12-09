import { d, money, type ScheduleRow } from '@acp/engine';

export interface PeriodSummary {
  /** "2027" for a year, "2027-03" for a month. */
  period: string;
  payments: number;
  totalPaid: string;
  scheduled: string;
  additional: string;
  interest: string;
  principal: string;
  fees: string;
  endingBalance: string;
  cumulativeInterest: string;
}

/** Adds up the schedule by calendar year or month. Sums are exact decimals, never floats. */
export function summarize(rows: ScheduleRow[], by: 'year' | 'month'): PeriodSummary[] {
  const groups = new Map<string, ScheduleRow[]>();
  for (const r of rows) {
    const key = by === 'year' ? r.date.slice(0, 4) : r.date.slice(0, 7);
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }
  return [...groups].map(([period, list]) => {
    const total = (pick: (r: ScheduleRow) => string) =>
      money(list.reduce((acc, r) => acc.plus(pick(r)), d(0)));
    const last = list[list.length - 1]!;
    return {
      period,
      payments: list.length,
      totalPaid: total((r) => r.totalPayment),
      scheduled: total((r) => r.scheduledPayment),
      additional: total((r) => r.additionalPayment),
      interest: total((r) => r.interest),
      principal: total((r) => r.principal),
      fees: total((r) => r.fees),
      endingBalance: last.endingBalance,
      cumulativeInterest: last.cumulativeInterest,
    };
  });
}

export type SortKey = keyof Pick<
  ScheduleRow,
  | 'number'
  | 'date'
  | 'beginningBalance'
  | 'scheduledPayment'
  | 'additionalPayment'
  | 'totalPayment'
  | 'interest'
  | 'principal'
  | 'fees'
  | 'endingBalance'
  | 'cumulativeInterest'
  | 'cumulativePrincipal'
  | 'ratePercent'
  | 'unpaidInterest'
>;

export function sortRows(rows: ScheduleRow[], key: SortKey, dir: 'asc' | 'desc'): ScheduleRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  const cmp =
    key === 'number'
      ? (a: ScheduleRow, b: ScheduleRow) => a.number - b.number
      : key === 'date'
        ? (a: ScheduleRow, b: ScheduleRow) => a.date.localeCompare(b.date) || a.number - b.number
        : (a: ScheduleRow, b: ScheduleRow) => d(a[key]).cmp(b[key]) || a.number - b.number;
  return [...rows].sort((a, b) => sign * cmp(a, b));
}

/**
 * Matches a search against a row: a payment number ("12", "#12"), a date or part of one
 * ("2027-03"), or an amount as shown or typed ("1,199.10", "$1199.1").
 */
export function matchesSearch(row: ScheduleRow, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const num = q.replace(/^#/, '');
  if (/^\d+$/.test(num) && String(row.paymentNumber ?? '') === num) return true;
  if (row.date.includes(q)) return true;
  const amount = q.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d*)?$/.test(amount)) return false;
  const target = d(amount);
  return [
    row.totalPayment,
    row.scheduledPayment,
    row.additionalPayment,
    row.interest,
    row.principal,
    row.beginningBalance,
    row.endingBalance,
  ].some((v) => d(v).eq(target) || v.startsWith(amount));
}
