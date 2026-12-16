import { DonutChart, ScaleTypes, SimpleBarChart, TruncationTypes } from '@carbon/charts-react';
import '@carbon/charts-react/styles.css';
import type { ChartPoint } from '../utils/overview';
import { statusColours } from '../utils/overview';

const total = (points: ChartPoint[]) => points.reduce((sum, point) => sum + point.value, 0);
const common = { resizable: true, toolbar: { enabled: false } };

// Accounts split by status: active, waiting on their invitation, deactivated.
export function StatusChart({ points }: { points: ChartPoint[] }) {
  return (
    <section className="overview-panel" aria-labelledby="status-chart-title">
      <h2 id="status-chart-title">Accounts by status</h2>
      {total(points) === 0 ? (
        <p className="platform__muted">No accounts yet.</p>
      ) : (
        <DonutChart
          data={points}
          options={{
            ...common,
            height: '240px',
            color: { scale: statusColours },
            donut: { center: { label: 'people' }, alignment: 'center' },
            legend: { alignment: 'center', position: 'bottom', truncation: { type: TruncationTypes.NONE } },
          }}
        />
      )}
    </section>
  );
}

// People added in each of the last six months.
export function AddedChart({ points }: { points: ChartPoint[] }) {
  const highest = Math.max(0, ...points.map((point) => point.value));
  return (
    <section className="overview-panel" aria-labelledby="added-chart-title">
      <div className="overview-panel__head">
        <h2 id="added-chart-title">People added per month</h2>
        <span className="platform__muted">Last 6 months</span>
      </div>
      {total(points) === 0 ? (
        <p className="platform__muted">Nobody was added in the last 6 months.</p>
      ) : (
        <SimpleBarChart
          data={points}
          options={{
            ...common,
            height: '240px',
            color: { scale: { 'People added': '#1d4ed8' } },
            legend: { enabled: false },
            bars: { maxWidth: 48 },
            axes: {
              left: {
                mapsTo: 'value',
                // Whole numbers only for small counts.
                ticks: { values: highest <= 8 ? Array.from({ length: highest + 1 }, (_, index) => index) : undefined },
              },
              bottom: { mapsTo: 'key', scaleType: ScaleTypes.LABELS },
            },
          }}
        />
      )}
    </section>
  );
}
