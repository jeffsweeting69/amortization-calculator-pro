const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

/** Formats an engine money string ("1199.10") for display. Display only: never parsed back. */
export function formatMoney(value: string, whole = false): string {
  return (whole ? usdWhole : usd).format(Number(value));
}

export function formatPercent(value: string | null, places = 3): string {
  if (value === null) return 'Not applicable';
  return `${Number(value).toFixed(places)}%`;
}

const dateFmt = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const monthFmt = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export function formatDate(iso: string): string {
  return dateFmt.format(new Date(`${iso}T00:00:00Z`));
}

export function formatMonth(iso: string): string {
  return monthFmt.format(new Date(`${iso}T00:00:00Z`));
}

export function formatDuration(payments: number, perYear: number): string {
  const months = Math.round((payments * 12) / perYear);
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts = [
    y ? `${y} year${y === 1 ? '' : 's'}` : '',
    m ? `${m} month${m === 1 ? '' : 's'}` : '',
  ].filter(Boolean);
  return parts.join(' ') || 'under a month';
}
