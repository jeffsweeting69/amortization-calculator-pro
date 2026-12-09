'use client';

/**
 * Small chart building blocks for the tools and guides. Pages load this file on demand
 * (next/dynamic), so the chart library is not part of their first download.
 */
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '@/lib/format';

export interface Series {
  key: string;
  name: string;
  color: string;
  /** Points only, no line (for example lender-confirmed balances). */
  dotsOnly?: boolean;
}

type Row = Record<string, string | number | null>;

const axis = {
  stroke: '#e5e7eb',
  tick: { fill: '#6b7280', fontSize: 12 },
  tickLine: false,
} as const;

const money = (v: unknown) => formatMoney(Number(v).toFixed(2));

export function LineSeriesChart({
  data,
  xKey,
  series,
  xFormatter,
  yFormatter,
  yWidth = 56,
  tooltipLabel,
  zeroLine,
  autoDomain,
  legend = true,
}: {
  data: Row[];
  xKey: string;
  series: Series[];
  xFormatter?: (v: string) => string;
  yFormatter: (v: number) => string;
  yWidth?: number;
  tooltipLabel?: (v: string) => string;
  zeroLine?: boolean;
  autoDomain?: boolean;
  legend?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid stroke="#e5e7eb" vertical={false} />
        <XAxis dataKey={xKey} {...axis} minTickGap={32} tickFormatter={xFormatter} />
        <YAxis
          tickFormatter={yFormatter}
          width={yWidth}
          {...axis}
          axisLine={false}
          {...(autoDomain ? { domain: ['auto', 'auto'] as [string, string] } : {})}
        />
        {zeroLine ? <ReferenceLine y={0} stroke="#6b7280" /> : null}
        <Tooltip
          formatter={money}
          labelFormatter={tooltipLabel ? (v) => tooltipLabel(String(v)) : undefined}
        />
        {legend ? (
          <Legend
            wrapperStyle={{ fontSize: 12 }}
            formatter={(v: string) => <span style={{ color: '#1f2937' }}>{v}</span>}
          />
        ) : null}
        {series.map((s) =>
          s.dotsOnly ? (
            <Line
              key={s.key}
              name={s.name}
              dataKey={s.key}
              stroke={s.color}
              strokeWidth={0}
              dot={{ r: 5, fill: s.color, stroke: '#fff', strokeWidth: 2 }}
              legendType="circle"
              isAnimationActive={false}
            />
          ) : (
            <Line
              key={s.key}
              name={s.name}
              dataKey={s.key}
              stroke={s.color}
              strokeWidth={2}
              dot={false}
              legendType="plainline"
              isAnimationActive={false}
            />
          ),
        )}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function StackedBarChart({
  data,
  xKey,
  series,
  yFormatter,
}: {
  data: Row[];
  xKey: string;
  series: Series[];
  yFormatter: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid stroke="#e5e7eb" vertical={false} />
        <XAxis dataKey={xKey} {...axis} minTickGap={24} />
        <YAxis width={64} {...axis} axisLine={false} tickFormatter={yFormatter} />
        <Tooltip formatter={money} />
        <Legend />
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.name}
            stackId="a"
            fill={s.color}
            stroke="#fff"
            strokeWidth={1}
            {...(i === series.length - 1
              ? { radius: [4, 4, 0, 0] as [number, number, number, number] }
              : {})}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
