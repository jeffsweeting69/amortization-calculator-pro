'use client';

import dynamic from 'next/dynamic';

const placeholder = () => <div className="h-full w-full animate-pulse rounded bg-background" />;

export const LineSeriesChart = dynamic(
  () => import('./SimpleCharts').then((m) => m.LineSeriesChart),
  { ssr: false, loading: placeholder },
);

export const StackedBarChart = dynamic(
  () => import('./SimpleCharts').then((m) => m.StackedBarChart),
  { ssr: false, loading: placeholder },
);
