import { Checkmark } from '@carbon/icons-react';
import type { RecommendationStatus } from '../../issues/types/issue.types';

const stages: RecommendationStatus[] = [
  'Pending review',
  'Open',
  'Pending acceptance',
  'In progress',
  'Pending approval',
  'Closed',
];

interface RecommendationStepsProps {
  status: RecommendationStatus;
  needsAcceptance: boolean;
}

// The stages a recommendation goes through, as steps joined by a line (the same look as the
// Issue detail page). Steps before the current one are ticked; an overdue one shows on In progress.
function RecommendationSteps({ status, needsAcceptance }: RecommendationStepsProps) {
  const shown = needsAcceptance ? stages : stages.filter((stage) => stage !== 'Pending acceptance');
  const overdue = status === 'Overdue';
  const current = shown.indexOf(overdue ? 'In progress' : status);
  const closed = status === 'Closed';

  return (
    <section className="recommendation-steps" aria-label="Progress">
      <ol>
        {shown.map((stage, index) => {
          const done = index < current || (closed && index === current);
          const here = index === current && !closed;
          const state = done ? 'done' : here ? (overdue ? 'late' : 'here') : 'later';
          return (
            <li key={stage} className={`recommendation-steps__step recommendation-steps__step--${state}`}>
              <span className="recommendation-steps__marker" aria-hidden="true">
                {done ? <Checkmark size={14} /> : index + 1}
              </span>
              <span className="recommendation-steps__label">
                {stage}
                <span className="cds--visually-hidden">
                  {done ? ', done' : here ? ', current step' : ', not yet'}
                </span>
              </span>
              {here && overdue && <span className="recommendation-steps__late">Overdue</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default RecommendationSteps;
