import { pieLayout, type PieSlice } from '../utils/overviewPeriods';
import { useWidth } from './useWidth';

interface StatusPieProps {
  slices: PieSlice[];
  note: string;
  title?: string;
  // The full name for screen readers, when the title only makes sense under its section heading.
  label?: string;
  // Text when there is nothing to draw.
  empty?: string;
}

const HEIGHT = 250;

function point(cx: number, cy: number, radius: number, angle: number) {
  return [cx + radius * Math.sin(angle), cy - radius * Math.cos(angle)] as const;
}

// Recommendations by status: a full pie, each slice named outside it on a short line.
function StatusPie({
  slices,
  note,
  title = 'Recommendations by status',
  label,
  empty = 'No recommendations yet.',
}: StatusPieProps) {
  const { ref, width } = useWidth<HTMLDivElement>(360);
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const cy = HEIGHT / 2;
  // Each side needs room for its longest label (about 6.5px a letter at 12px) and the line to it;
  // the pie takes the space between, and moves over when one side's labels are longer.
  const sides = pieLayout(slices, cy, 80, HEIGHT);
  const room = (side: 'left' | 'right') =>
    Math.max(
      0,
      ...sides.filter((label) => label.side === side).map((label) => `${label.label} ${label.percent}%`.length),
    ) *
      6.5 +
    40;
  const leftRoom = room('left');
  const rightRoom = room('right');
  // Too narrow for labels beside the pie: the legend above names the slices instead.
  const showLabels = width - leftRoom - rightRoom >= 90;
  const radius = showLabels
    ? Math.min(92, (width - leftRoom - rightRoom) / 2, HEIGHT / 2 - 30)
    : Math.min(92, width / 2 - 8, HEIGHT / 2 - 12);
  const cx = showLabels ? leftRoom + (width - leftRoom - rightRoom) / 2 : width / 2;
  const labels = pieLayout(slices, cy, radius, HEIGHT);

  return (
    <section className="overview-chart status-pie" aria-label={label ?? title}>
      <div className="overview-chart__head">
        <h2>{title}</h2>
        <span className="overview-chart__note">{note}</span>
      </div>
      {total > 0 && (
        <ul className="chart-legend chart-legend--wrap">
          {labels.map((label) => (
            <li key={label.label}>
              <i style={{ background: label.colour }} />
              {label.label}
            </li>
          ))}
        </ul>
      )}
      <div ref={ref} className="overview-chart__plot">
        {total === 0 ? (
          <p className="overview-chart__empty">{empty}</p>
        ) : (
          <svg width={width} height={HEIGHT} role="img" aria-label={label ?? title}>
            {labels.map((label) => {
              const [x1, y1] = point(cx, cy, radius, label.start);
              const [x2, y2] = point(cx, cy, radius, label.end);
              const large = label.end - label.start > Math.PI ? 1 : 0;
              const shape =
                labels.length === 1 ? (
                  <circle cx={cx} cy={cy} r={radius} fill={label.colour} />
                ) : (
                  <path
                    d={`M${cx},${cy} L${x1},${y1} A${radius},${radius} 0 ${large} 1 ${x2},${y2} Z`}
                    fill={label.colour}
                  />
                );
              return (
                <g key={label.label}>
                  {shape}
                  <title>{`${label.label}: ${label.value} (${label.percent}%)`}</title>
                </g>
              );
            })}
            {showLabels &&
              labels.map((label) => {
                const middle = (label.start + label.end) / 2;
                const [ex, ey] = point(cx, cy, radius, middle);
                const [kx] = point(cx, cy, radius + 14, middle);
                const right = label.side === 'right';
                const tx = right ? Math.max(kx, cx + radius * 0.6) + 14 : Math.min(kx, cx - radius * 0.6) - 14;
                return (
                  <g key={`${label.label}-label`} aria-hidden="true">
                    <polyline
                      points={`${ex},${ey} ${kx},${label.labelY} ${tx},${label.labelY}`}
                      fill="none"
                      stroke="#a8afac"
                      strokeWidth={1}
                    />
                    <text
                      x={right ? tx + 4 : tx - 4}
                      y={label.labelY + 4}
                      textAnchor={right ? 'start' : 'end'}
                      className="pie-label"
                    >
                      {label.label} <tspan className="pie-label__percent">{label.percent}%</tspan>
                    </text>
                  </g>
                );
              })}
          </svg>
        )}
      </div>
      <ul className="cds--visually-hidden">
        {labels.map((label) => (
          <li key={label.label}>{`${label.label}: ${label.value} (${label.percent}%)`}</li>
        ))}
      </ul>
    </section>
  );
}

export default StatusPie;
