/**
 * Calendar dates as ISO strings (YYYY-MM-DD), computed in UTC so results never
 * depend on the user's time zone.
 */
export type IsoDate = string;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export interface Ymd {
  y: number;
  m: number; // 1-12
  d: number;
}

export function parseIso(date: IsoDate): Ymd {
  const match = ISO.exec(date);
  if (!match) throw new RangeError(`Invalid date "${date}", expected YYYY-MM-DD`);
  const ymd = { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
  if (ymd.m < 1 || ymd.m > 12 || ymd.d < 1 || ymd.d > daysInMonth(ymd.y, ymd.m)) {
    throw new RangeError(`Invalid date "${date}"`);
  }
  return ymd;
}

export function isValidIso(date: string): boolean {
  try {
    parseIso(date);
    return true;
  } catch {
    return false;
  }
}

export function toIso({ y, m, d }: Ymd): IsoDate {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 30;
}

export function toEpochDay(date: IsoDate): number {
  const { y, m, d } = parseIso(date);
  return Date.UTC(y, m - 1, d) / MS_PER_DAY;
}

export function fromEpochDay(day: number): IsoDate {
  const dt = new Date(day * MS_PER_DAY);
  return toIso({ y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() });
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromEpochDay(toEpochDay(date) + days);
}

/** Actual days from `a` to `b` (negative if b is earlier). */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return toEpochDay(b) - toEpochDay(a);
}

/**
 * Adds whole months. `anchorDay` is the day of month the series is due on; when the
 * target month is shorter, the last day of that month is used (Jan 31 -> Feb 28 -> Mar 31).
 */
export function addMonths(date: IsoDate, months: number, anchorDay?: number): IsoDate {
  const { y, m, d } = parseIso(date);
  const index = y * 12 + (m - 1) + months;
  const ty = Math.floor(index / 12);
  const tm = (index % 12) + 1;
  const day = Math.min(anchorDay ?? d, daysInMonth(ty, tm));
  return toIso({ y: ty, m: tm, d: day });
}

export function isLastDayOfMonth(date: IsoDate): boolean {
  const { y, m, d } = parseIso(date);
  return d === daysInMonth(y, m);
}

export function compareIso(a: IsoDate, b: IsoDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
