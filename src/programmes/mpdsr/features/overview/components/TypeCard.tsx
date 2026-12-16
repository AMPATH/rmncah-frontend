import type { TypeFigure } from '../utils/overviewPeriods';
import { useWidth } from './useWidth';

interface TypeCardProps {
  figure: TypeFigure;
  colour: string;
  months: string[];
  // The highest month across all the cards, so the three lines share one scale.
  scaleMax: number;
}

const HEIGHT = 46;

// A line of the last 6 months, with a light fill under it and a dot on the latest month.
function Trend({ values, colour, months, scaleMax }: { values: number[]; colour: string; months: string[]; scaleMax: number }) {
  const { ref, width } = useWidth<HTMLDivElement>(280);
  const max = Math.max(scaleMax, ...values, 1);
  const pad = 5;
  const x = (index: number) => pad + ((width - pad * 2) * index) / Math.max(values.length - 1, 1);
  const y = (value: number) => HEIGHT - pad - ((HEIGHT - pad * 2) * value) / max;
  const line = values.map((value, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  const last = values.length - 1;
  return (
    <div ref={ref} className="type-card__trend">
      <svg width={width} height={HEIGHT} aria-hidden="true">
        <polygon points={`${x(0)},${HEIGHT} ${line} ${x(last)},${HEIGHT}`} fill={colour} opacity={0.1} />
        <polyline points={line} fill="none" stroke={colour} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(last)} cy={y(values[last])} r={3.5} fill={colour} />
      </svg>
      <div className="type-card__trend-axis" aria-hidden="true">
        <span>{months[0]}</span>
        <span>Last 6 months</span>
        <span>{months[last]}</span>
      </div>
    </div>
  );
}

function TypeCard({ figure, colour, months, scaleMax }: TypeCardProps) {
  return (
    <section className="type-card" style={{ borderTopColor: colour }} aria-label={`${figure.label} summary`}>
      <h3 className="type-card__title" style={{ color: colour }}>
        {figure.label}
      </h3>
      <p className="type-card__count">{figure.count}</p>
      <p className={`type-card__change type-card__change--${figure.change.direction}`}>{figure.change.text}</p>
      <Trend values={figure.months} colour={colour} months={months} scaleMax={scaleMax} />
      <p className="cds--visually-hidden">
        By month: {months.map((month, index) => `${month} ${figure.months[index]}`).join(', ')}
      </p>
    </section>
  );
}

export default TypeCard;
