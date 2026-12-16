import type { BarRow } from '../utils/reportCharts';

interface BarListProps {
  title: string;
  // The full name for screen readers, when the title only makes sense under its section heading.
  label?: string;
  rows: BarRow[];
  note?: string;
  // A key for the colours, when they stand for something (the delay levels).
  colourKey?: { label: string; colour: string }[];
}

// Ranked rows: the name, a bar as long as its share of the biggest, and the number.
function BarList({ title, label, rows, note, colourKey }: BarListProps) {
  const most = Math.max(1, ...rows.map((row) => row.value));
  return (
    <section className="report-card bar-chart" aria-label={label ?? title}>
      <div className="overview-chart__head">
        <h2>{title}</h2>
        {note && <span className="overview-chart__note">{note}</span>}
      </div>
      {colourKey && (
        <ul className="chart-legend chart-legend--wrap">
          {colourKey.map((item) => (
            <li key={item.label}>
              <i style={{ background: item.colour }} />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      {rows.length === 0 ? (
        <p className="overview-chart__empty">None recorded.</p>
      ) : (
        <ul className="bar-chart__rows">
          {rows.map((row) => (
            <li key={row.label} className="bar-chart__row">
              <span className="bar-chart__label" title={row.label}>
                {row.label}
                {row.group && <span className="cds--visually-hidden">{` (${row.group})`}</span>}
              </span>
              <span className="bar-chart__track" aria-hidden="true">
                <span style={{ width: `${(row.value / most) * 100}%`, background: row.colour }} />
              </span>
              <span className="bar-chart__value">{row.value}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default BarList;
