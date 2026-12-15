import type { ReportCharts } from '../utils/reportCharts';
import { typeColours } from '../utils/reportCharts';

// All cases with its split by type, then a ring for each rate the MOH asks about.
function ReportHeadline({ totals, rings }: Pick<ReportCharts, 'totals' | 'rings'>) {
  const parts = [
    { label: 'maternal', value: totals.maternal, colour: typeColours.Maternal },
    { label: 'perinatal', value: totals.perinatal, colour: typeColours.Perinatal },
    { label: 'near miss', value: totals.nearMiss, colour: typeColours['Near miss'] },
  ];
  return (
    <div className="report-headline">
      <section className="report-card report-total" aria-label="All cases">
        <p className="report-total__label">All cases</p>
        <p className="report-total__count">{totals.all}</p>
        <span className="report-total__split" aria-hidden="true">
          {parts.map((part) => (
            <span key={part.label} style={{ flex: part.value, background: part.colour }} />
          ))}
        </span>
        <p className="report-total__note">{parts.map((part) => `${part.value} ${part.label}`).join(' · ')}</p>
      </section>
      {rings.map((ring) => {
        const r = 30;
        const circumference = 2 * Math.PI * r;
        const share = ring.percent === null ? 0 : Math.max(0, Math.min(100, ring.percent));
        return (
          <section key={ring.label} className="report-card report-ring" aria-label={ring.label}>
            <svg width={76} height={76} viewBox="0 0 76 76" aria-hidden="true">
              <circle cx={38} cy={38} r={r} fill="none" stroke="#e8ecea" strokeWidth={8} />
              {share > 0 && (
                <circle
                  cx={38}
                  cy={38}
                  r={r}
                  fill="none"
                  stroke={ring.colour}
                  strokeWidth={8}
                  strokeLinecap="round"
                  strokeDasharray={`${(circumference * share) / 100} ${circumference}`}
                  transform="rotate(-90 38 38)"
                />
              )}
              <text x={38} y={43} textAnchor="middle" className="report-ring__percent">
                {ring.percent === null ? '—' : `${Math.round(ring.percent)}%`}
              </text>
            </svg>
            <div>
              <p className="report-ring__label">{ring.label}</p>
              <p className="report-ring__detail">{ring.detail}</p>
              <p className={ring.alert ? 'report-ring__note report-ring__note--alert' : 'report-ring__note'}>{ring.note}</p>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default ReportHeadline;
