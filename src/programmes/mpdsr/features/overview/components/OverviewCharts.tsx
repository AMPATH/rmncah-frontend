import { DonutChart, ScaleTypes, StackedBarChart, TruncationTypes } from '@carbon/charts-react';
import '@carbon/charts-react/styles.css';
import type { ChartPoint } from '../utils/chartFigures';
import { statusColours, typeColours } from '../utils/chartFigures';
import './OverviewCharts.scss';

interface ChartCardProps {
  title: string;
  note: string;
  empty: boolean;
  emptyText: string;
  children: React.ReactNode;
}

// A white card with a title, a short note on what is counted, and the chart.
function ChartCard({ title, note, empty, emptyText, children }: ChartCardProps) {
  return (
    <section className="chart-card" aria-label={title}>
      <header className="chart-card__header">
        <h2>{title}</h2>
        <span>{note}</span>
      </header>
      {empty ? <p className="chart-card__empty">{emptyText}</p> : children}
    </section>
  );
}

const total = (points: ChartPoint[]) => points.reduce((sum, point) => sum + point.value, 0);

// Whole-number ticks for small counts, so an axis never shows 0.2 of an issue.
function wholeTicks(points: ChartPoint[]): number[] | undefined {
  const sums = new Map<string, number>();
  for (const point of points) sums.set(point.key ?? '', (sums.get(point.key ?? '') ?? 0) + point.value);
  const highest = Math.max(0, ...sums.values());
  return highest <= 8 ? Array.from({ length: highest + 1 }, (_, index) => index) : undefined;
}
const common = { resizable: true, toolbar: { enabled: false }, legend: { alignment: 'center' as const } };

export function TypeDonut({ points, note }: { points: ChartPoint[]; note: string }) {
  return (
    <ChartCard title="Issues by type" note={note} empty={total(points) === 0} emptyText="No issues logged in this period.">
      <DonutChart
        data={points}
        options={{
          ...common,
          height: '260px',
          color: { scale: typeColours },
          donut: { center: { label: 'issues' }, alignment: 'center' },
          legend: { alignment: 'center', position: 'right' },
        }}
      />
    </ChartCard>
  );
}

export function StatusDonut({ points, note }: { points: ChartPoint[]; note: string }) {
  return (
    <ChartCard title="Recommendations by status" note={note} empty={points.length === 0} emptyText="No recommendations yet.">
      <DonutChart
        data={points}
        options={{
          ...common,
          height: '260px',
          color: { scale: statusColours as Record<string, string> },
          donut: { center: { label: 'recommendations' }, alignment: 'center' },
          legend: { alignment: 'center', position: 'right' },
        }}
      />
    </ChartCard>
  );
}

export function MonthlyBars({ points, note }: { points: ChartPoint[]; note: string }) {
  return (
    <ChartCard title="Issues by month" note={note} empty={total(points) === 0} emptyText="No issues logged in these months.">
      <StackedBarChart
        data={points}
        options={{
          ...common,
          height: '300px',
          color: { scale: typeColours },
          axes: {
            left: { mapsTo: 'value', stacked: true, ticks: { values: wholeTicks(points) } },
            bottom: { mapsTo: 'key', scaleType: ScaleTypes.LABELS },
          },
          bars: { maxWidth: 48 },
        }}
      />
    </ChartCard>
  );
}

export function PlaceBars({ points, note }: { points: ChartPoint[]; note: string }) {
  return (
    <ChartCard title="Places with the most issues" note={note} empty={total(points) === 0} emptyText="No issues logged in this period.">
      <StackedBarChart
        data={points}
        options={{
          ...common,
          height: '300px',
          color: { scale: typeColours },
          axes: {
            left: {
              mapsTo: 'key',
              scaleType: ScaleTypes.LABELS,
              truncation: { type: TruncationTypes.END_LINE, threshold: 22, numCharacter: 22 },
            },
            bottom: { mapsTo: 'value', stacked: true, ticks: { values: wholeTicks(points) } },
          },
          bars: { maxWidth: 28 },
        }}
      />
    </ChartCard>
  );
}
