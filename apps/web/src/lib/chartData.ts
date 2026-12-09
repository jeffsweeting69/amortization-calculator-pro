import { d, type LoanResult, type ScheduleRow } from '@acp/engine';

export interface MonthPoint {
  /** "2027-03" */
  month: string;
  /** Last payment date in the month. */
  date: string;
  principal: number;
  interest: number;
  balance: number;
  cumulativeInterest: number;
  originalBalance?: number;
  originalCumulativeInterest?: number;
}

function byMonth(rows: ScheduleRow[]) {
  const out = new Map<
    string,
    {
      date: string;
      principal: ReturnType<typeof d>;
      interest: ReturnType<typeof d>;
      balance: string;
      cum: string;
    }
  >();
  for (const r of rows) {
    const key = r.date.slice(0, 7);
    const cur = out.get(key);
    out.set(key, {
      date: r.date,
      principal: (cur?.principal ?? d(0)).plus(r.principal),
      interest: (cur?.interest ?? d(0)).plus(r.interest),
      balance: r.endingBalance,
      cum: r.cumulativeInterest,
    });
  }
  return out;
}

/**
 * One point per month that has a payment in either loan. After a loan is paid off its balance
 * stays at zero and its cumulative interest stays flat, so the two lines can be compared to the end.
 * Money is summed as decimals and only turned into numbers for drawing.
 */
export function monthlySeries(result: LoanResult, original?: LoanResult | null): MonthPoint[] {
  return fillGaps(rawMonthlySeries(result, original));
}

function rawMonthlySeries(result: LoanResult, original?: LoanResult | null): MonthPoint[] {
  const cur = byMonth(result.schedule);
  const orig = original ? byMonth(original.schedule) : null;
  const months = [...new Set([...cur.keys(), ...(orig?.keys() ?? [])])].sort();
  const lastCum = { cur: 0, orig: 0 };
  return months.map((month) => {
    const c = cur.get(month);
    const o = orig?.get(month);
    if (c) lastCum.cur = Number(c.cum);
    if (o) lastCum.orig = Number(o.cum);
    const curEnded = !c && month > [...cur.keys()].at(-1)!;
    const point: MonthPoint = {
      month,
      date: c?.date ?? o?.date ?? `${month}-01`,
      principal: c ? c.principal.toNumber() : 0,
      interest: c ? c.interest.toNumber() : 0,
      balance: c ? Number(c.balance) : curEnded ? 0 : NaN,
      cumulativeInterest: lastCum.cur,
    };
    if (orig) {
      point.originalBalance = o ? Number(o.balance) : month > [...orig.keys()].at(-1)! ? 0 : NaN;
      point.originalCumulativeInterest = lastCum.orig;
    }
    return point;
  });
}

/** Carries the last known balance into months where a loan had no payment (charts need no gaps). */
export function fillGaps(points: MonthPoint[]): MonthPoint[] {
  let bal = NaN;
  let obal = NaN;
  return points.map((p) => {
    if (!Number.isNaN(p.balance)) bal = p.balance;
    if (p.originalBalance !== undefined && !Number.isNaN(p.originalBalance))
      obal = p.originalBalance;
    return {
      ...p,
      balance: bal,
      ...(p.originalBalance !== undefined ? { originalBalance: obal } : {}),
    };
  });
}

export interface YearPoint {
  year: string;
  principal: number;
  interest: number;
  balance: number;
  cumulativeInterest: number;
  originalBalance?: number;
  originalCumulativeInterest?: number;
}

/** Year-end view of the monthly series, for the bar chart and the accessible tables. */
export function yearlySeries(points: MonthPoint[]): YearPoint[] {
  const out = new Map<string, YearPoint>();
  for (const p of points) {
    const year = p.month.slice(0, 4);
    const y = out.get(year);
    out.set(year, {
      year,
      principal: (y?.principal ?? 0) + p.principal,
      interest: (y?.interest ?? 0) + p.interest,
      balance: p.balance,
      cumulativeInterest: p.cumulativeInterest,
      ...(p.originalBalance !== undefined
        ? {
            originalBalance: p.originalBalance,
            originalCumulativeInterest: p.originalCumulativeInterest,
          }
        : {}),
    });
  }
  // Round the float sums back to cents for display.
  return [...out.values()].map((y) => ({
    ...y,
    principal: Math.round(y.principal * 100) / 100,
    interest: Math.round(y.interest * 100) / 100,
  }));
}
