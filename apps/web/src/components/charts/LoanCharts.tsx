'use client';

import type { LoanComparison, LoanResult } from '@acp/engine';
import { useMemo, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import { monthlySeries, yearlySeries, type MonthPoint } from '@/lib/chartData';
import { formatDate, formatMoney } from '@/lib/format';

/* Validated with the dataviz palette checks: blue and orange pass colorblind separation on white.
   Orange is under 3:1 contrast, so every chart also has a data table. "Original" is a gray dashed
   reference line, never a third hue. */
const C = {
  principal: '#257de0',
  interest: '#f47230',
  original: '#6b7280',
  grid: '#e5e7eb',
  text: '#6b7280',
};

const usd = (n: number) => formatMoney(n.toFixed(2));
const usdShort = (n: number) =>
  Math.abs(n) >= 1000 ? `$${Math.round(n / 1000).toLocaleString('en-US')}k` : `$${Math.round(n)}`;
const dollars = (v: number) => '$' + Math.round(v).toLocaleString('en-US');
const legendProps = {
  itemSorter: null,
  wrapperStyle: { fontSize: 12 },
  formatter: (value: string) => <span style={{ color: '#1f2937' }}>{value}</span>,
} as const;
const axis = { stroke: C.grid, tick: { fill: C.text, fontSize: 12 }, tickLine: false };

function ChartCard({
  id,
  title,
  description,
  table,
  children,
  height = 'h-64',
}: {
  height?: string;
  id: string;
  title: string;
  description: string;
  table: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure
      className="rounded-3xl border border-border-button-default bg-background-primary-default p-5"
      aria-labelledby={`${id}-title`}
      data-testid={`chart-${id}`}
    >
      <figcaption>
        <h3 id={`${id}-title`} className="text-title-3-semibold text-text-primary">
          {title}
        </h3>
        <p className="mt-0.5 text-sm text-muted">{description}</p>
      </figcaption>
      <div className={`mt-4 ${height}`}>{children}</div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium text-primary">
          Show the data as a table
        </summary>
        <div className="mt-2 max-h-72 overflow-auto rounded-2xl border border-border-button-default">{table}</div>
      </details>
    </figure>
  );
}

function DataTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: (string | number)[][];
}) {
  return (
    <table className="w-full border-collapse text-right text-xs">
      <caption className="sr-only">{caption}</caption>
      <thead className="sticky top-0 bg-background text-muted">
        <tr>
          {head.map((h) => (
            <th key={h} scope="col" className="px-2 py-1.5 font-medium first:text-left">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="num">
        {rows.map((r) => (
          <tr key={String(r[0])} className="border-t border-border-button-default">
            {r.map((v, i) =>
              i === 0 ? (
                <th key={i} scope="row" className="px-2 py-1 text-left font-normal">
                  {v}
                </th>
              ) : (
                <td key={i} className="px-2 py-1">
                  {v}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Hover card: date, principal, interest, balance and cumulative interest for the month. */
function MonthTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  const p = active && payload?.[0] ? (payload[0].payload as MonthPoint) : null;
  if (!p) return null;
  return (
    <div className="rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-ink">{formatDate(p.date)}</p>
      <dl className="num mt-1 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5">
        <dt className="text-muted">Principal paid</dt>
        <dd className="text-right">{usd(p.principal)}</dd>
        <dt className="text-muted">Interest paid</dt>
        <dd className="text-right">{usd(p.interest)}</dd>
        <dt className="text-muted">Balance</dt>
        <dd className="text-right">{usd(p.balance)}</dd>
        <dt className="text-muted">Cumulative interest</dt>
        <dd className="text-right">{usd(p.cumulativeInterest)}</dd>
        {p.originalBalance !== undefined ? (
          <>
            <dt className="text-muted">Original balance</dt>
            <dd className="text-right">{usd(p.originalBalance)}</dd>
            <dt className="text-muted">Original cumulative interest</dt>
            <dd className="text-right">{usd(p.originalCumulativeInterest ?? 0)}</dd>
          </>
        ) : null}
      </dl>
    </div>
  );
}

function YearTooltip({ active, payload, label }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-ink">{label}</p>
      <dl className="num mt-1 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5">
        {payload.map((e) => (
          <div key={String(e.dataKey)} className="contents">
            <dt className="flex items-center gap-1.5 text-muted">
              <span className="inline-block size-2 rounded-full" style={{ background: e.color }} />
              {e.name}
            </dt>
            <dd className="text-right">{usd(Number(e.value))}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const yearTick = (m: string) => m.slice(0, 4);

export interface LoanChartsProps {
  result: LoanResult;
  original?: LoanResult | null;
  comparison?: LoanComparison | null;
}

/** All loan charts. Each has a data table, so nothing depends on seeing the chart. */
export function LoanCharts({ result, original, comparison }: LoanChartsProps) {
  const points = useMemo(() => monthlySeries(result, original), [result, original]);
  const years = useMemo(() => yearlySeries(points), [points]);
  const hasOriginal = Boolean(original && comparison);
  const s = result.summary;
  // Ticks at January of every few years keep the time axis readable.
  const ticks = useMemo(() => {
    const step = Math.max(1, Math.ceil(years.length / 8));
    return points
      .filter((p, i) => i === 0 || p.month.endsWith('-01') || p.month === points[0]!.month)
      .map((p) => p.month)
      .filter((m, i, all) => all.indexOf(m) === i)
      .filter((_, i) => i % step === 0);
  }, [points, years.length]);

  const breakdown = [
    {
      name: 'Total',
      principal: Number(s.totalPrincipal),
      interest: Number(s.totalInterest),
      fees: Number(s.totalFees),
    },
  ];

  return (
    <section aria-labelledby="charts-heading" className="flex flex-col gap-5">
      <h2 id="charts-heading" className="font-heading text-lg font-semibold">
        Charts
      </h2>
      <div className="grid gap-5">
        <ChartCard
          id="balance"
          title="Balance over time"
          description={
            hasOriginal
              ? 'Remaining balance with your changes, against the loan as written.'
              : 'Remaining balance after each payment.'
          }
          table={
            <DataTable
              caption="Year-end balance"
              head={hasOriginal ? ['Year', 'Balance', 'Original balance'] : ['Year', 'Balance']}
              rows={years.map((y) =>
                hasOriginal
                  ? [y.year, usd(y.balance), usd(y.originalBalance ?? 0)]
                  : [y.year, usd(y.balance)],
              )}
            />
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="month" ticks={ticks} tickFormatter={yearTick} {...axis} />
              <YAxis tickFormatter={usdShort} width={56} {...axis} axisLine={false} />
              <Tooltip content={MonthTooltip} cursor={{ stroke: C.text, strokeDasharray: '3 3' }} />
              {hasOriginal ? <Legend iconType="plainline" {...legendProps} /> : null}
              {hasOriginal ? (
                <Line
                  name="Loan as written"
                  dataKey="originalBalance"
                  stroke={C.original}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  dot={false}
                  isAnimationActive={false}
                />
              ) : null}
              <Line
                name={hasOriginal ? 'With your changes' : 'Balance'}
                dataKey="balance"
                stroke={C.principal}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <PaymentRateCharts result={result} />

        <ChartCard
          id="principal-interest"
          title="Principal and interest by year"
          description="How each year's payments split between paying down the loan and interest."
          table={
            <DataTable
              caption="Principal and interest paid each year"
              head={['Year', 'Principal', 'Interest']}
              rows={years.map((y) => [y.year, usd(y.principal), usd(y.interest)])}
            />
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={years}
              margin={{ top: 8, right: 16, bottom: 0, left: 8 }}
              barCategoryGap={2}
            >
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="year" {...axis} minTickGap={16} />
              <YAxis tickFormatter={usdShort} width={56} {...axis} axisLine={false} />
              <Tooltip content={YearTooltip} cursor={{ fill: 'rgba(107,114,128,0.08)' }} />
              <Legend {...legendProps} />
              <Bar
                name="Principal"
                dataKey="principal"
                stackId="a"
                fill={C.principal}
                stroke="#fff"
                strokeWidth={1}
                isAnimationActive={false}
              />
              <Bar
                name="Interest"
                dataKey="interest"
                stackId="a"
                fill={C.interest}
                stroke="#fff"
                strokeWidth={1}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          id="cumulative-interest"
          title="Cumulative interest"
          description={
            hasOriginal
              ? 'Total interest paid so far, with your changes and as written.'
              : 'Total interest paid so far.'
          }
          table={
            <DataTable
              caption="Cumulative interest at year end"
              head={
                hasOriginal
                  ? ['Year', 'Cumulative interest', 'Original']
                  : ['Year', 'Cumulative interest']
              }
              rows={years.map((y) =>
                hasOriginal
                  ? [y.year, usd(y.cumulativeInterest), usd(y.originalCumulativeInterest ?? 0)]
                  : [y.year, usd(y.cumulativeInterest)],
              )}
            />
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="month" ticks={ticks} tickFormatter={yearTick} {...axis} />
              <YAxis tickFormatter={usdShort} width={56} {...axis} axisLine={false} />
              <Tooltip content={MonthTooltip} cursor={{ stroke: C.text, strokeDasharray: '3 3' }} />
              {hasOriginal ? <Legend iconType="plainline" {...legendProps} /> : null}
              {hasOriginal ? (
                <Line
                  name="Loan as written"
                  dataKey="originalCumulativeInterest"
                  stroke={C.original}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  dot={false}
                  isAnimationActive={false}
                />
              ) : null}
              <Line
                name={hasOriginal ? 'With your changes' : 'Cumulative interest'}
                dataKey="cumulativeInterest"
                stroke={C.interest}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          id="breakdown"
          height="h-32"
          title="Where your payments go"
          description="Everything you pay over the life of the loan, split into principal, interest and fees."
          table={
            <DataTable
              caption="Total paid by type"
              head={['Part', 'Amount']}
              rows={[
                ['Principal', formatMoney(s.totalPrincipal)],
                ['Interest', formatMoney(s.totalInterest)],
                ['Fees', formatMoney(s.totalFees)],
                ['Total loan cost', formatMoney(s.totalLoanCost)],
              ]}
            />
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={breakdown}
              layout="vertical"
              margin={{ top: 24, right: 16, bottom: 0, left: 8 }}
              barSize={48}
            >
              <XAxis type="number" tickFormatter={usdShort} {...axis} />
              <YAxis type="category" dataKey="name" hide />
              <Tooltip content={YearTooltip} cursor={false} />
              <Legend {...legendProps} />
              <Bar
                name="Principal"
                dataKey="principal"
                stackId="a"
                fill={C.principal}
                stroke="#fff"
                strokeWidth={2}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="principal"
                  position="insideLeft"
                  formatter={(v) => usdShort(Number(v))}
                  fill="#fff"
                  fontSize={12}
                />
              </Bar>
              <Bar
                name="Interest"
                dataKey="interest"
                stackId="a"
                fill={C.interest}
                stroke="#fff"
                strokeWidth={2}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="interest"
                  position="insideLeft"
                  formatter={(v) => usdShort(Number(v))}
                  fill="#1f2937"
                  fontSize={12}
                />
              </Bar>
              {Number(s.totalFees) > 0 ? (
                <Bar
                  name="Fees"
                  dataKey="fees"
                  stackId="a"
                  fill="#6a4ce2"
                  stroke="#fff"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              ) : null}
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {comparison ? (
          <SavingsCharts comparison={comparison} firstPaymentDate={result.input.firstPaymentDate} />
        ) : null}
      </div>
    </section>
  );
}

interface PaymentPoint {
  date: string;
  number: number;
  payment: number;
  rate: number;
}

function PaymentTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  const p = active && payload?.[0] ? (payload[0].payload as PaymentPoint) : null;
  if (!p) return null;
  return (
    <div className="rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 text-xs shadow-md">
      <p className="font-medium">
        Payment {p.number}, {formatDate(p.date)}
      </p>
      <p className="num mt-1">Payment {usd(p.payment)}</p>
      <p className="num">Rate {p.rate.toFixed(3)}%</p>
    </div>
  );
}

/**
 * Payment and rate over time, for loans whose payment or rate changes. Two separate charts with
 * their own axes, never one dual-axis chart. A balloon is left out of the payment line (it would
 * flatten everything else) and called out in the description instead.
 */
function PaymentRateCharts({ result }: { result: LoanResult }) {
  const s = result.summary;
  const points = useMemo<PaymentPoint[]>(
    () =>
      result.schedule
        .filter((r) => r.kind === 'scheduled' && !(r.isFinal && r.includesBalloon))
        .map((r) => ({
          date: r.date,
          number: r.paymentNumber ?? r.number,
          payment: Number(r.scheduledPayment),
          rate: Number(r.ratePercent),
        })),
    [result],
  );
  const paymentChanges = s.paymentChanges.length > 1;
  const rateChanges = s.highestRatePercent !== s.lowestRatePercent;
  if (!paymentChanges && !rateChanges) return null;
  const tick = (iso: string) => iso.slice(0, 4);
  const yearly = points.filter(
    (p, i) => i === 0 || p.date.slice(0, 4) !== points[i - 1]!.date.slice(0, 4),
  );
  const balloon = Number(s.balloonAmount) > 0;
  return (
    <>
      {paymentChanges ? (
        <ChartCard
          id="payment"
          title="Payment over time"
          description={`The scheduled payment for each period.${balloon ? ` The final payment includes a ${formatMoney(s.balloonAmount)} balloon, not shown in the line.` : ''}`}
          table={
            <DataTable
              caption="Payment changes"
              head={['From payment', 'Date', 'Payment', 'Rate']}
              rows={s.paymentChanges.map((c) => [
                c.paymentNumber,
                c.date,
                formatMoney(c.payment),
                `${Number(c.ratePercent).toFixed(3)}%`,
              ])}
            />
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="date" tickFormatter={tick} minTickGap={32} {...axis} />
              <YAxis
                tickFormatter={dollars}
                width={64}
                {...axis}
                axisLine={false}
                domain={[0, 'auto']}
              />
              <Tooltip
                content={PaymentTooltip}
                cursor={{ stroke: C.text, strokeDasharray: '3 3' }}
              />
              <Line
                name="Payment"
                type="stepAfter"
                dataKey="payment"
                stroke={C.principal}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      ) : null}
      {rateChanges ? (
        <ChartCard
          id="rate"
          title="Interest rate over time"
          description={`The rate charged in each period, from ${Number(s.lowestRatePercent).toFixed(3)}% to ${Number(s.highestRatePercent).toFixed(3)}%.`}
          table={
            <DataTable
              caption="Rate at the start of each year"
              head={['Year', 'Rate']}
              rows={yearly.map((p) => [p.date.slice(0, 4), `${p.rate.toFixed(3)}%`])}
            />
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="date" tickFormatter={tick} minTickGap={32} {...axis} />
              <YAxis
                tickFormatter={(v: number) => `${v}%`}
                width={56}
                {...axis}
                axisLine={false}
                domain={[0, 'auto']}
              />
              <Tooltip
                content={PaymentTooltip}
                cursor={{ stroke: C.text, strokeDasharray: '3 3' }}
              />
              <Line
                name="Rate"
                type="stepAfter"
                dataKey="rate"
                stroke={C.principal}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      ) : null}
    </>
  );
}

function yearsBetween(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (365.25 * 86400000);
}

function SavingsCharts({
  comparison: c,
  firstPaymentDate,
}: {
  comparison: LoanComparison;
  firstPaymentDate: string;
}) {
  const interest = [
    { name: 'As written', value: Number(c.originalTotalInterest) },
    { name: 'With your changes', value: Number(c.newTotalInterest) },
  ];
  const timeline = [
    {
      name: 'As written',
      date: c.originalPayoffDate,
      years: Math.round(yearsBetween(firstPaymentDate, c.originalPayoffDate) * 10) / 10,
    },
    {
      name: 'With your changes',
      date: c.newPayoffDate,
      years: Math.round(yearsBetween(firstPaymentDate, c.newPayoffDate) * 10) / 10,
    },
  ];
  return (
    <>
      <ChartCard
        id="interest-savings"
        title="Interest savings"
        description={`Total interest as written and with your changes. You save ${formatMoney(c.interestSaved)}.`}
        table={
          <DataTable
            caption="Total interest compared"
            head={['Loan', 'Total interest']}
            rows={[
              ...interest.map((i) => [i.name, usd(i.value)]),
              ['Interest saved', formatMoney(c.interestSaved)],
            ]}
          />
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={interest}
            margin={{ top: 24, right: 16, bottom: 0, left: 8 }}
            barSize={72}
          >
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis dataKey="name" {...axis} />
            <YAxis tickFormatter={usdShort} width={56} {...axis} axisLine={false} />
            <Bar
              dataKey="value"
              name="Total interest"
              fill={C.interest}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="value"
                position="top"
                formatter={(v) => usd(Number(v))}
                fill="#1f2937"
                fontSize={12}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard
        id="payoff-timeline"
        height="h-44"
        title="Payoff timeline"
        description="Years from your first payment to payoff."
        table={
          <DataTable
            caption="Payoff dates compared"
            head={['Loan', 'Payoff date', 'Years from first payment']}
            rows={timeline.map((t) => [t.name, formatDate(t.date), t.years.toFixed(1)])}
          />
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={timeline}
            layout="vertical"
            margin={{ top: 8, right: 120, bottom: 0, left: 8 }}
            barSize={36}
          >
            <CartesianGrid stroke={C.grid} horizontal={false} />
            <XAxis type="number" unit=" yr" {...axis} />
            <YAxis type="category" dataKey="name" width={120} {...axis} axisLine={false} />
            <Bar dataKey="years" radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {timeline.map((t, i) => (
                <Cell key={t.name} fill={i === 0 ? C.original : C.principal} />
              ))}
              <LabelList
                dataKey="date"
                position="right"
                formatter={(v) => formatDate(String(v))}
                fill="#1f2937"
                fontSize={12}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </>
  );
}
