
import { Button, ProgressBar, Tag } from '@carbon/react'
import { ArrowLeft } from '@carbon/icons-react'

import type {
  MentorCohortReport,
  MentorCohortReportMentee,
} from '../../services/mentor-cohort-report.service'

interface CohortSubmissionDetailsProps {
  report: MentorCohortReport
  onBack: () => void
}

function getStatusType(status: string) {
  switch (status.toUpperCase()) {
    case 'COMPLETED':
    case 'PASSED':
      return 'green'
    case 'ACTIVE':
    case 'IN_PROGRESS':
      return 'blue'
    case 'PAUSED':
    case 'NOT_STARTED':
      return 'warm-gray'
    case 'FAILED':
    case 'CANCELLED':
    case 'REMOVED':
      return 'red'
    default:
      return 'gray'
  }
}

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function formatDate(value: string | null | undefined) {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function formatPercentage(value: number | null | undefined) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) {
    return '—'
  }

  return `${value.toFixed(1)}%`
}

function formatCount(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString()
    : '—'
}

function formatAssessmentScore(
  score: number | string | null,
  passMark: number | string | null,
) {
  if (score === null && passMark === null) return 'Score unavailable'

  return `${score ?? '—'} / ${passMark ?? '—'}`
}

function MetricCard({
  label,
  value,
  description,
}: {
  label: string
  value: string | number
  description?: string
}) {
  return (
    <article className="cohort-report-metric">
      <span className="cohort-report-metric__label">{label}</span>
      <strong className="cohort-report-metric__value">{value}</strong>
      {description && (
        <span className="cohort-report-metric__description">
          {description}
        </span>
      )}
    </article>
  )
}

function InformationItem({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="cohort-report-information__item">
      <span>{label}</span>
      <strong>{value || '—'}</strong>
    </div>
  )
}

function SectionHeading({
  title,
  description,
  count,
}: {
  title: string
  description?: string
  count?: number
}) {
  return (
    <div className="cohort-report-section-heading">
      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>

      {typeof count === 'number' && (
        <span className="cohort-report-section-heading__count">
          {count}
        </span>
      )}
    </div>
  )
}

function MenteeModuleProgress({
  mentee,
}: {
  mentee: MentorCohortReportMentee
}) {
  if (mentee.modules.length === 0) {
    return (
      <div className="cohort-report-empty-state cohort-report-empty-state--compact">
        <h4>No module progress recorded</h4>
        <p>
          The system has not recorded any module progress for this mentee.
          Module activity will appear here when available.
        </p>
      </div>
    )
  }

  return (
    <div className="cohort-report-module-list">
      {mentee.modules.map((progress) => {
        const validProgress =
          typeof progress.progressPercentage === 'number' &&
          Number.isFinite(progress.progressPercentage) &&
          progress.progressPercentage >= 0 &&
          progress.progressPercentage <= 100

        const moduleTitle =
          progress.module?.title || 'Module unavailable'

        return (
          <article
            className="cohort-report-module-card"
            key={progress.progressId}
          >
            <div className="cohort-report-module-card__header">
              <div>
                <h5>{moduleTitle}</h5>
                {progress.module?.description && (
                  <p>{progress.module.description}</p>
                )}
              </div>

              <Tag type={getStatusType(progress.status)}>
                {formatStatus(progress.status)}
              </Tag>
            </div>

            <div className="cohort-report-module-card__progress">
              <div className="cohort-report-progress-label">
                <span>Recorded progress</span>
                <strong>
                  {formatPercentage(progress.progressPercentage)}
                </strong>
              </div>

              {validProgress ? (
                <ProgressBar
                  value={progress.progressPercentage}
                  max={100}
                  label={`Progress for ${moduleTitle}`}
                  hideLabel
                />
              ) : (
                <span className="cohort-report-unavailable">
                  Progress unavailable
                </span>
              )}
            </div>

            <div className="cohort-report-module-card__dates">
              <div>
                <span>Started</span>
                <strong>{formatDate(progress.startedAt)}</strong>
              </div>
              <div>
                <span>Completed</span>
                <strong>{formatDate(progress.completedAt)}</strong>
              </div>
            </div>

            {progress.assessments.length > 0 && (
              <div className="cohort-report-assessments">
                <div className="cohort-report-assessments__heading">
                  <h6>Assessment attempts</h6>
                  <span>
                    {progress.assessments.length}{' '}
                    {progress.assessments.length === 1
                      ? 'attempt'
                      : 'attempts'}
                  </span>
                </div>

                {progress.assessments.map((attempt) => (
                  <div
                    className="cohort-report-assessment"
                    key={attempt.id}
                  >
                    <div className="cohort-report-assessment__information">
                      <strong>{attempt.title || 'Assessment'}</strong>
                      <span>
                        Attempt {attempt.attemptNumber}
                        {attempt.type ? ` · ${attempt.type}` : ''}
                      </span>
                    </div>

                    <div className="cohort-report-assessment__result">
                      <span>
                        {formatAssessmentScore(
                          attempt.score,
                          attempt.passMark,
                        )}
                      </span>

                      <Tag type={getStatusType(attempt.status)}>
                        {formatStatus(attempt.status)}
                      </Tag>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

function MenteeReport({
  mentee,
}: {
  mentee: MentorCohortReportMentee
}) {
  const membershipStatus = mentee.membership.status

  return (
    <article className="cohort-report-mentee">
      <div className="cohort-report-mentee__header">
        <div className="cohort-report-mentee__identity">
          <div className="cohort-report-mentee__avatar" aria-hidden="true">
            {(mentee.fullName || 'M').trim().charAt(0).toUpperCase()}
          </div>

          <div>
            <h4>{mentee.fullName || 'Unnamed mentee'}</h4>
            <p>{mentee.email || 'Email unavailable'}</p>
          </div>
        </div>

        <Tag type={getStatusType(membershipStatus)}>
          {formatStatus(membershipStatus)}
        </Tag>
      </div>

      <div className="cohort-report-mentee__metrics">
        <div>
          <span>Recorded modules</span>
          <strong>{formatCount(mentee.summary.totalModules)}</strong>
        </div>

        <div>
          <span>Completed modules</span>
          <strong>{formatCount(mentee.summary.completedModules)}</strong>
        </div>

        <div>
          <span>Average recorded progress</span>
          <strong>
            {formatPercentage(
              mentee.summary.averageProgressPercentage,
            )}
          </strong>
        </div>

        <div>
          <span>Assessment attempts</span>
          <strong>
            {formatCount(mentee.summary.totalAssessmentAttempts)}
          </strong>
        </div>
      </div>

      <div className="cohort-report-mentee__learning">
        <div className="cohort-report-mentee__learning-heading">
          <h5>Learning activity</h5>
          <span>
            {mentee.modules.length}{' '}
            {mentee.modules.length === 1
              ? 'record'
              : 'records'}
          </span>
        </div>

        <MenteeModuleProgress mentee={mentee} />
      </div>
    </article>
  )
}

function CohortSubmissionDetails({
  report,
  onBack,
}: CohortSubmissionDetailsProps) {
  const { cohort, facility, summary } = report

  const participation = [
    { label: 'Active', value: summary.activeMentees, status: 'ACTIVE' },
    {
      label: 'Completed',
      value: summary.completedMentees,
      status: 'COMPLETED',
    },
    { label: 'Paused', value: summary.pausedMentees, status: 'PAUSED' },
    {
      label: 'Transferred',
      value: summary.transferredMentees,
      status: 'TRANSFERRED',
    },
    { label: 'Removed', value: summary.removedMentees, status: 'REMOVED' },
  ]

  return (
    <section className="cohort-submission-details">
      <div className="cohort-report-toolbar">
        <Button
          kind="ghost"
          size="sm"
          renderIcon={ArrowLeft}
          onClick={onBack}
        >
          Back to reports
        </Button>

        <span className="cohort-report-toolbar__generated">
          Generated {formatDate(report.generatedAt)}
        </span>
      </div>

      <header className="cohort-report-hero">
        <div className="cohort-report-hero__main">
          <p className="submission-eyebrow">COHORT REPORT</p>

          <h2>{cohort.name || 'Unnamed cohort'}</h2>

          <div className="cohort-report-hero__facility">
            <span>{facility?.name || 'Facility information unavailable'}</span>

            {facility?.mflCode && (
              <>
                <span aria-hidden="true">·</span>
                <span>MFL {facility.mflCode}</span>
              </>
            )}
          </div>
        </div>

        <div className="cohort-report-hero__status">
          <Tag type={getStatusType(cohort.status)}>
            {formatStatus(cohort.status)}
          </Tag>
          {facility && (
            <Tag type={facility.isActive ? 'green' : 'warm-gray'}>
              Facility {facility.isActive ? 'Active' : 'Inactive'}
            </Tag>
          )}
        </div>
      </header>

      <div className="cohort-report-metrics">
        <MetricCard
          label="Total mentees"
          value={formatCount(summary.totalMentees)}
          description="Cohort membership records"
        />

        <MetricCard
          label="Active mentees"
          value={formatCount(summary.activeMentees)}
          description="Currently active"
        />

        <MetricCard
          label="Average recorded progress"
          value={formatPercentage(summary.averageProgressPercentage)}
          description="Based on recorded progress"
        />

        <MetricCard
          label="Assessment attempts"
          value={formatCount(summary.totalAssessmentAttempts)}
          description="Recorded attempts"
        />
      </div>

      <section className="cohort-report-section">
        <SectionHeading
          title="Cohort information"
          description="Key details and reporting period for this cohort."
        />

        <div className="cohort-report-information">
          <InformationItem
            label="Description"
            value={cohort.description || '—'}
          />

          <InformationItem
            label="Facility level"
            value={facility?.level || '—'}
          />

          <InformationItem
            label="Facility status"
            value={
              facility
                ? facility.isActive
                  ? 'Active'
                  : 'Inactive'
                : '—'
            }
          />

          <InformationItem
            label="Start date"
            value={formatDate(cohort.startDate)}
          />

          <InformationItem
            label="End date"
            value={formatDate(cohort.endDate)}
          />

          <InformationItem
            label="Report generated"
            value={formatDate(report.generatedAt)}
          />
        </div>
      </section>

      <section className="cohort-report-section">
        <SectionHeading
          title="Mentee participation"
          description="Distribution of mentees by their current cohort membership status."
        />

        <div className="cohort-report-participation">
          {participation.map((item) => (
            <article
              className="cohort-report-participation__item"
              key={item.label}
            >
              <div className="cohort-report-participation__label">
                <span className={`cohort-report-participation__indicator cohort-report-participation__indicator--${item.status.toLowerCase()}`} />
                <span>{item.label}</span>
              </div>

              <strong>{formatCount(item.value)}</strong>
            </article>
          ))}
        </div>
      </section>

      <section className="cohort-report-section">
        <SectionHeading
          title="Assigned modules"
          description="Learning modules assigned to this cohort."
          count={report.assignedModules.length}
        />

        {report.assignedModules.length > 0 ? (
          <div className="cohort-report-assigned-modules">
            {report.assignedModules.map((assignment) => (
              <article
                className="cohort-report-assigned-module"
                key={assignment.assignmentId}
              >
                <div className="cohort-report-assigned-module__main">
                  <h4>{assignment.module.title}</h4>
                  <p>
                    {assignment.module.description ||
                      'No module description available.'}
                  </p>
                </div>

                <div className="cohort-report-assigned-module__meta">
                  <Tag type={getStatusType(assignment.module.status)}>
                    {formatStatus(assignment.module.status)}
                  </Tag>

                  <span>
                    Assigned {formatDate(assignment.assignedAt)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="cohort-report-empty-state">
            <h4>No assigned modules</h4>
            <p>
              There are currently no assigned learning modules recorded
              for this cohort.
            </p>
          </div>
        )}
      </section>

      <section className="cohort-report-section">
        <SectionHeading
          title="Mentee learning progress"
          description="Individual learning progress and assessment activity recorded by the system."
          count={report.mentees.length}
        />

        {report.mentees.length > 0 ? (
          <div className="cohort-report-mentees">
            {report.mentees.map((mentee) => (
              <MenteeReport key={mentee.id} mentee={mentee} />
            ))}
          </div>
        ) : (
          <div className="cohort-report-empty-state">
            <h4>No mentee records available</h4>
            <p>
              There are currently no mentee report records available
              for this cohort.
            </p>
          </div>
        )}
      </section>
    </section>
  )
}

export default CohortSubmissionDetails
