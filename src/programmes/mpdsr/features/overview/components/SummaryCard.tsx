import type { Period, TrackedType } from '../utils/trackerFigures';
import { weekChange } from '../utils/chartFigures';

interface SummaryCardProps {
  title: string;
  type: TrackedType;
  cells: { period: Period; count: number }[];
}

// One type of issue: this week's count big, how it compares with last week, and the other periods below.
function SummaryCard({ title, type, cells }: SummaryCardProps) {
  const countOf = (key: Period['key']) => cells.find((cell) => cell.period.key === key)?.count ?? 0;
  const change = weekChange(countOf('this-week'), countOf('last-week'));
  const others = cells.filter((cell) => cell.period.key !== 'this-week');

  return (
    <section className={`summary-card summary-card--${type}`} aria-label={`${title} summary`}>
      <h2 className="summary-card__title">{title}</h2>
      <p className="summary-card__main">
        <span className="summary-card__count">{countOf('this-week')}</span>
        <span className="summary-card__unit">this week</span>
      </p>
      <p className={`summary-card__change summary-card__change--${change.direction}`}>{change.text}</p>
      <dl className="summary-card__periods">
        {others.map(({ period, count }) => (
          <div key={period.key}>
            <dt>{period.label}</dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default SummaryCard;
