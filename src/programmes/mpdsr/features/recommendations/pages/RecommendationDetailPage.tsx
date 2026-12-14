import { Link, useParams } from 'react-router';
import { DataTableSkeleton } from '@carbon/react';
import { ArrowLeft } from '@carbon/icons-react';
import { useCurrentUser } from '../../../context/currentUserContext';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import InfoList from '../../../components/shared/InfoList';
import StatusTag from '../../../components/shared/StatusTag';
import { useRecommendation } from '../hooks/useRecommendation';
import RecommendationSteps from '../components/RecommendationSteps';
import RecommendationActions from '../components/RecommendationActions';
import RecommendationHistory from '../components/RecommendationHistory';
import RecommendationNotFound from '../components/RecommendationNotFound';
import EvidenceList from '../components/EvidenceList';
import { daysBetween, getToday } from '../../../utils/dates';
import '../recommendations.scss';

const classificationLabels: Record<string, string> = {
  immediate: 'Immediate (1 month)',
  intermediate: 'Intermediate (3 months)',
  'long-term': 'Long term (6 months)',
};

const issueTypeLabels: Record<string, string> = {
  maternal: 'Maternal',
  perinatal: 'Perinatal',
  'near-miss': 'Near miss',
};

// How far off the due date is, for anything still open: days left, due today, or days overdue.
function dueNote(dueDate: string, status: string): { text: string; late: boolean } | null {
  if (!dueDate || status === 'Closed' || status === 'Cancelled') return null;
  const days = daysBetween(getToday(), dueDate);
  if (days > 0) return { text: `${days} ${days === 1 ? 'day' : 'days'} left`, late: false };
  if (days === 0) return { text: 'Due today', late: false };
  return { text: `${-days} ${days === -1 ? 'day' : 'days'} overdue`, late: true };
}

function RecommendationDetailPage() {
  const { code = '' } = useParams();
  const { currentUser, users } = useCurrentUser();
  const { recommendation, issue, events, evidence, loading, failed, error } = useRecommendation(code);

  const holder = users.find((user) => user.id === recommendation?.responsiblePersonId);
  const due = recommendation ? dueNote(recommendation.dueDate, recommendation.status) : null;

  return (
    <div className="page">
      {recommendation?.issueCode && (
        <Link className="recommendation-detail__back" to={`/issues/${recommendation.issueCode}`}>
          <ArrowLeft size={16} aria-hidden="true" /> {recommendation.issueCode}
        </Link>
      )}
      <div className="page-header">
        <div>
          <h1 className="recommendation-detail__title">
            {code}
            {recommendation && <StatusTag status={recommendation.status} />}
          </h1>
          <p className="recommendation-detail__lead">{recommendation?.text ?? 'Recommendation'}</p>
        </div>
      </div>

      {failed && <ApiErrorNotice error={error} />}

      {loading ? (
        <DataTableSkeleton columnCount={2} rowCount={6} showHeader={false} showToolbar={false} />
      ) : !recommendation ? (
        <RecommendationNotFound />
      ) : (
        <>
          <RecommendationSteps
            status={recommendation.status}
            needsAcceptance={
              recommendation.level === 'sub-county' ||
              recommendation.level === 'county' ||
              recommendation.status === 'Pending acceptance' ||
              events.some((event) => event.toStatus === 'Pending acceptance')
            }
          />

          <section className="form-card recommendation-detail__next" aria-labelledby="recommendation-next">
            <h2 id="recommendation-next" className="form-section-title">
              Next step
            </h2>
            <RecommendationActions
              recommendation={recommendation}
              user={currentUser}
              holderName={holder?.fullName ?? recommendation.backend?.holderName}
            />
          </section>

          <div className="recommendation-detail">
            <section className="form-card">
              <h2 className="form-section-title">Details</h2>
              <InfoList
                items={[
                  {
                    label: 'Linked issue',
                    value: (
                      <>
                        <Link className="recommendation-detail__issue" to={`/issues/${recommendation.issueCode}`}>
                          {recommendation.issueCode}
                        </Link>
                        {issue && ` · ${issueTypeLabels[issue.issueType] ?? issue.issueType} · ${issue.loggedAt}`}
                      </>
                    ),
                  },
                  { label: 'Gap identified', value: recommendation.gap || '—' },
                  {
                    label: 'Responsible person',
                    value: holder
                      ? `${holder.fullName} (${holder.cadre})`
                      : recommendation.backend?.holderName ||
                        (recommendation.status === 'Pending review' ? 'Set by the chair at the case review' : '—'),
                  },
                  { label: 'Level of implementation', value: recommendation.level || 'Set by the chair at the case review' },
                  {
                    label: 'Classification',
                    value: classificationLabels[recommendation.classification] ?? recommendation.classification,
                  },
                  {
                    label: 'Due date',
                    value: (
                      <>
                        {recommendation.dueDate}
                        {due && (
                          <span className={due.late ? 'recommendation-detail__due recommendation-detail__due--late' : 'recommendation-detail__due'}>
                            {' '}
                            · {due.text}
                          </span>
                        )}
                      </>
                    ),
                  },
                  { label: 'Date logged', value: recommendation.dateLogged },
                  { label: 'Times redone', value: recommendation.timesRedone },
                ]}
              />
            </section>

            <div className="recommendation-detail__side">
              <section className="form-card">
                <h2 className="form-section-title">History</h2>
                <RecommendationHistory recommendation={recommendation} events={events} />
              </section>

              <section className="form-card">
                <h2 className="form-section-title">Evidence</h2>
                <EvidenceList files={evidence} />
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default RecommendationDetailPage;
