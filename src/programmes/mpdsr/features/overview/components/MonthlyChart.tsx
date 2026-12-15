import { useState, type ReactNode } from 'react';
import { axisFor, type MonthSeries } from '../utils/overviewPeriods';
import { useWidth } from './useWidth';

type View = 'bars' | 'lines' | 'table';
const HEIGHT = 250;
const PAD = { top: 16, right: 12, bottom: 30, left: 34 };

function savedView(key: string, withTable: boolean): View {
  try {
    const saved = localStorage.getItem(key);
    return saved === 'lines' || (saved === 'table' && withTable) ? saved : 'bars';
  } catch {
    return 'bars';
  }
}

interface MonthlyChartProps {
  data: MonthSeries;
  colours: Record<string, string>;
  title?: string;
  note?: string;
  // Where the Bars / Lines choice is kept in this browser.
  storageKey?: string;
  // Given, a third choice shows this table instead of the chart.
  table?: ReactNode;
}

// Issues by month for each type, as grouped bars or as lines. The choice is kept in this browser.
function MonthlyChart({
  data,
  colours,
  title = 'Issues by month',
  note = 'Last 6 months, by date logged',
  storageKey = 'mpdsr.overview.monthlyView',
  table,
}: MonthlyChartProps) {
  const [view, setView] = useState<View>(() => savedView(storageKey, table !== undefined));
  const titleId = `${storageKey}-title`;
  const views: View[] = table === undefined ? ['bars', 'lines'] : ['bars', 'lines', 'table'];
  const { ref, width } = useWidth<HTMLDivElement>(560);

  function choose(next: View) {
    setView(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // Storage blocked: the choice lasts until the page is left.
    }
  }

  const max = Math.max(0, ...data.series.flatMap((series) => series.values));
  const { top, ticks } = axisFor(max);
  const plotWidth = Math.max(width - PAD.left - PAD.right, 10);
  const base = HEIGHT - PAD.bottom;
  const y = (value: number) => base - ((base - PAD.top) * value) / top;
  const slot = plotWidth / data.months.length;
  const centre = (index: number) => PAD.left + slot * index + slot / 2;
  const count = data.series.length;
  const gap = 3;
  const barWidth = Math.min(18, (slot * 0.62 - gap * (count - 1)) / count);
  const groupWidth = barWidth * count + gap * (count - 1);

  return (
    <section className="overview-chart monthly-chart" aria-labelledby={titleId}>
      <div className="overview-chart__head">
        <h2 id={titleId}>{title}</h2>
        <div className="view-switch" role="group" aria-label="Show as">
          {views.map((option) => (
            <button key={option} type="button" aria-pressed={view === option} onClick={() => choose(option)}>
              {option === 'bars' ? 'Bars' : option === 'lines' ? 'Lines' : 'Table'}
            </button>
          ))}
        </div>
      </div>
      <div className="overview-chart__sub">
        <span>{note}</span>
        <ul className="chart-legend">
          {data.series.map((series) => (
            <li key={series.name}>
              <i style={{ background: colours[series.name] }} />
              {series.name}
            </li>
          ))}
        </ul>
      </div>
      {view === 'table' && table}
      <div ref={ref} className="overview-chart__plot" hidden={view === 'table'}>
        <svg width={width} height={HEIGHT} role="img" aria-label={`${title}, shown as ${view}`}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? '#c6ccca' : '#eef0ef'}
              />
              <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" className="chart-axis">
                {tick}
              </text>
            </g>
          ))}
          {data.months.map((month, index) => (
            <text key={month} x={centre(index)} y={base + 20} textAnchor="middle" className="chart-axis chart-axis--x">
              {month}
            </text>
          ))}

          {view === 'bars' &&
            data.months.map((month, index) =>
              data.series.map((series, seriesIndex) => {
                const value = series.values[index];
                const x = centre(index) - groupWidth / 2 + seriesIndex * (barWidth + gap);
                const colour = colours[series.name];
                if (value === 0) {
                  return (
                    <rect
                      key={`${month}-${series.name}`}
                      x={x}
                      y={base - 1.5}
                      width={barWidth}
                      height={1.5}
                      fill={colour}
                      opacity={0.35}
                    />
                  );
                }
                const height = base - y(value);
                const radius = Math.min(3, barWidth / 2, height);
                return (
                  <path
                    key={`${month}-${series.name}`}
                    d={`M${x},${base} V${y(value) + radius} Q${x},${y(value)} ${x + radius},${y(value)} H${x + barWidth - radius} Q${x + barWidth},${y(value)} ${x + barWidth},${y(value) + radius} V${base} Z`}
                    fill={colour}
                  >
                    <title>{`${series.name}, ${month}: ${value}`}</title>
                  </path>
                );
              }),
            )}

          {view === 'lines' &&
            data.series.map((series) => {
              const colour = colours[series.name];
              const points = series.values.map((value, index) => [centre(index), y(value)] as const);
              const path = points
                .map(([px, py], index) => `${index === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`)
                .join(' ');
              return (
                <g key={series.name}>
                  <path
                    d={`${path} L${points[points.length - 1][0]},${base} L${points[0][0]},${base} Z`}
                    fill={colour}
                    opacity={0.07}
                  />
                  <path d={path} fill="none" stroke={colour} strokeWidth={2.5} strokeLinejoin="round" />
                  {points.map(([px, py], index) => (
                    <circle key={index} cx={px} cy={py} r={4} fill="#ffffff" stroke={colour} strokeWidth={2}>
                      <title>{`${series.name}, ${data.months[index]}: ${series.values[index]}`}</title>
                    </circle>
                  ))}
                </g>
              );
            })}
        </svg>
      </div>
      <table className="cds--visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Month</th>
            {data.series.map((series) => (
              <th key={series.name}>{series.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.months.map((month, index) => (
            <tr key={month}>
              <th>{month}</th>
              {data.series.map((series) => (
                <td key={series.name}>{series.values[index]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default MonthlyChart;
