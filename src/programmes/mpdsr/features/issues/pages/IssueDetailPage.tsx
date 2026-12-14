import { Link, useNavigate, useParams } from 'react-router';
import { Button, DataTableSkeleton, InlineNotification, Tag } from '@carbon/react';
import { ArrowLeft, Checkmark, Edit, TaskApproved } from '@carbon/icons-react';
import { useCurrentUser } from '../../../context/currentUserContext';
import { can } from '../../../auth/permissions';
import { issuesInScope } from '../../../auth/scope';
import { useApiData } from '../../../hooks/useApiData';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import InfoList from '../../../components/shared/InfoList';
import RecommendationsTable from '../../overview/components/RecommendationsTable';
import { getIssueByCode, getRecommendationsOfIssue, toTableRow } from '../services/issueService';
import { formatDateTime } from '../../../utils/dates';
import { whyIssueBlocked } from '../utils/issueRules';
import { isReviewed } from '../utils/caseReview';
import type { StoredIssue, StoredRecommendation } from '../services/issueService';
import './IssueDetailPage.scss';
import '../../recommendations/recommendations.scss';
import { birthOutcomeLabels } from '../types/nearMiss.types';

const issueTypeLabels: Record<string, string> = {
  perinatal: 'Perinatal',
  maternal: 'Maternal',
  'near-miss': 'Near miss',
};

function orDash(value: string | undefined): string {
  return value && value.trim() !== '' ? value : '—';
}

// Text colour class per issue type, as on the Issues list.
const typeClasses: Record<string, string> = {
  maternal: 'issue-detail__type--maternal',
  perinatal: 'issue-detail__type--perinatal',
  'near-miss': 'issue-detail__type--near-miss',
};

interface ProgressStep {
  label: string;
  detail: string;
  done: boolean;
}

// Where the case stands: logged, notified, reviewed, then every recommendation closed.
function progressOf(issue: StoredIssue, recommendations: StoredRecommendation[]): ProgressStep[] {
  const closed = recommendations.filter((recommendation) => recommendation.status === 'Closed').length;
  const reviewed = isReviewed(issue);
  return [
    { label: 'Logged', detail: issue.dateLogged, done: true },
    {
      label: 'Notified',
      detail: orDash(issue.dateOfNotification) === '—' ? 'Not yet' : issue.dateOfNotification,
      done: orDash(issue.dateOfNotification) !== '—',
    },
    {
      label: 'Reviewed',
      detail: reviewed
        ? orDash(issue.review?.reviewDate) !== '—'
          ? (issue.review?.reviewDate ?? '')
          : (issue.review?.completedAt ?? '').slice(0, 10)
        : issue.cancelled
          ? 'Cancelled'
          : 'Waiting',
      done: reviewed,
    },
    {
      label: 'Recommendations closed',
      detail: recommendations.length === 0 ? 'None yet' : `${closed} of ${recommendations.length}`,
      done: recommendations.length > 0 && closed === recommendations.length,
    },
  ];
}

function IssueDetailPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { currentUser, users, scope } = useCurrentUser();
  const issuesData = useApiData<StoredIssue[]>(() => getIssueByCode(code), [], [code]);
  const recommendationsData = useApiData<StoredRecommendation[]>(() => getRecommendationsOfIssue(code), [], [code]);

  const issue = issuesInScope(issuesData.data, scope).find((item) => item.code === code);
  const ofIssue = recommendationsData.data.filter((recommendation) => recommendation.issueId === issue?.id);
  const recommendations = ofIssue.map(toTableRow);
  const steps = issue ? progressOf(issue, ofIssue) : [];
  const nameOf = (id: string) => users.find((user) => user.id === id)?.fullName ?? 'Unknown user';

  if (issuesData.loading || recommendationsData.loading) {
    return <DataTableSkeleton columnCount={2} rowCount={8} showHeader={false} showToolbar={false} />;
  }

  if (!issue) {
    return (
      <div className="page">
        {(issuesData.failed || recommendationsData.failed) && (
          <ApiErrorNotice error={issuesData.error ?? recommendationsData.error} />
        )}
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="Issue not found"
          subtitle="It may not exist, or it was logged at a place outside your responsibility."
        />
      </div>
    );
  }

  return (
    <div className="page">
      <Link className="issue-detail__back" to="/issues">
        <ArrowLeft size={16} aria-hidden="true" /> Issues
      </Link>
      <div className="page-header">
        <div>
          <h1 className="issue-detail__title">
            {issue.code}
            {!issue.cancelled && (
              <Tag type={isReviewed(issue) ? 'green' : 'purple'}>{isReviewed(issue) ? 'Reviewed' : 'Pending review'}</Tag>
            )}
          </h1>
          <p className="page-subtitle">
            <span className={typeClasses[issue.issueType] ?? ''}>{issueTypeLabels[issue.issueType] ?? issue.issueType}</span> ·{' '}
            {issue.loggedAt} · logged {issue.dateLogged}
          </p>
        </div>
        <div className="form-actions">
          {can(currentUser, 'issue.review') && !issue.cancelled && (
            <Button
              kind={isReviewed(issue) ? 'tertiary' : 'primary'}
              renderIcon={TaskApproved}
              onClick={() => navigate(`/issues/${issue.code}/review`)}
            >
              {isReviewed(issue) ? 'View review' : 'Review case'}
            </Button>
          )}
          {whyIssueBlocked('edit', issue, currentUser) === '' && (
            <Button kind="tertiary" renderIcon={Edit} onClick={() => navigate(`/issues/${issue.code}/edit`)}>
              Edit issue
            </Button>
          )}
        </div>
      </div>

      {issue.cancelled && (
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="This issue is cancelled"
          subtitle={issue.cancelReason ?? ''}
        />
      )}

      <section className="issue-detail__progress" aria-label="Progress">
        <ol>
          {steps.map((step, index) => (
            <li key={step.label} className={step.done ? 'issue-detail__step issue-detail__step--done' : 'issue-detail__step'}>
              <span className="issue-detail__marker" aria-hidden="true">
                {step.done ? <Checkmark size={14} /> : index + 1}
              </span>
              <span className="issue-detail__step-label">
                {step.label}
                <span className="cds--visually-hidden">{step.done ? ', done' : ', not yet'}</span>
              </span>
              <span className="issue-detail__step-detail">{step.detail}</span>
            </li>
          ))}
        </ol>
      </section>

      {issue.review && isReviewed(issue) && (
        <section className="form-card issue-detail__review">
          <h2 className="form-section-title">Case review</h2>
          <InfoList
            items={[
              { label: 'Review date', value: orDash(issue.review.reviewDate) },
              { label: 'Reviewed by', value: nameOf(issue.review.completedById) },
              { label: 'Final cause of death', value: orDash(issue.review.finalCause) },
              { label: 'Completed', value: formatDateTime(issue.review.completedAt) },
            ]}
          />
        </section>
      )}

      <div className="issue-detail">
        <section className="form-card">
          <h2 className="form-section-title">Case</h2>
          <InfoList
            items={[
              { label: 'Issue type', value: issueTypeLabels[issue.issueType] ?? issue.issueType },
              { label: 'Setting', value: orDash(issue.setting) },
              { label: 'Logged at', value: orDash(issue.loggedAt) },
              { label: 'Date of birth', value: orDash(issue.dateOfBirth) },
              { label: 'Gender', value: orDash(issue.gender) },
              { label: 'Cause of death', value: orDash(issue.causeOfDeath) },
              { label: 'Period of death', value: orDash(issue.periodOfDeath) },
              { label: 'Gestation (weeks)', value: orDash(issue.gestationWeeks) },
              { label: 'Days postpartum', value: orDash(issue.daysPostpartum) },
              ...(issue.issueType === 'perinatal'
                ? [{ label: 'Birth outcome', value: issue.birthOutcome ? birthOutcomeLabels[issue.birthOutcome] : '—' }]
                : []),
            ]}
          />
        </section>

        <div className="issue-detail__side">
          <section className="form-card">
            <h2 className="form-section-title">Dates</h2>
            <InfoList
              items={[
                { label: 'Date of death', value: orDash(issue.dateOfDeath) },
                { label: 'Date of notification', value: orDash(issue.dateOfNotification) },
                { label: 'Date of audit', value: orDash(issue.dateOfAudit) },
                { label: 'Date logged', value: issue.dateLogged },
              ]}
            />

            {issue.nearMiss && (
              <>
                <h2 className="form-section-title issue-detail__subtitle">Near miss</h2>
                <InfoList
                  items={[
                    { label: 'Date of complication', value: orDash(issue.nearMiss.dateOfComplication) },
                    { label: 'Period of complication', value: orDash(issue.nearMiss.periodOfComplication) },
                    { label: 'Date of admission', value: orDash(issue.nearMiss.dateOfAdmission) },
                    { label: 'Date of discharge', value: issue.nearMiss.dateOfDischarge || 'Not yet' },
                    { label: 'Parity', value: orDash(issue.nearMiss.parity) },
                    { label: 'Gestation (weeks)', value: orDash(issue.nearMiss.gestationWeeks) },
                    { label: 'Clinical summary', value: orDash(issue.nearMiss.clinicalSummary) },
                  ]}
                />
              </>
            )}
          </section>

          <section className="form-card">
            <h2 className="form-section-title">Contributing factors</h2>
            {issue.contributingFactors.length === 0 ? (
              <p className="empty-note">None recorded.</p>
            ) : (
              <div className="issue-detail__factors">
                {issue.contributingFactors.map((factor) => (
                  <Tag key={factor} type="cool-gray">
                    {factor}
                  </Tag>
                ))}
              </div>
            )}

            <h2 className="form-section-title issue-detail__subtitle">Comments</h2>
            <p className="issue-detail__comments">{orDash(issue.comments)}</p>
          </section>
        </div>
      </div>

      <RecommendationsTable
        recommendations={recommendations}
        description={`${recommendations.length} recommendation(s) for this issue. Open one to see its history and next steps.`}
      />
    </div>
  );
}

export default IssueDetailPage;
