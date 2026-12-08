
import { Button, Tag } from '@carbon/react'

import type { MentorApiLearningPlan } from '../../types/mentor.types.ts'

import LearningPlanModuleList from './LearningPlanModuleList'
import LearningPlanSessions from './LearningPlanSessions'

interface LearningPlanCardProps {
  plan: MentorApiLearningPlan
  expanded: boolean
  onToggle: () => void
}

function getPlanTagType(
  status: MentorApiLearningPlan['status'],
): 'gray' | 'blue' | 'green' | 'red' {
  switch (status) {
    case 'Completed':
      return 'green'
    case 'In Progress':
      return 'blue'
    case 'Cancelled':
      return 'red'
    default:
      return 'gray'
  }
}

function formatDate(value: string): string {
  if (!value) return 'Not specified'

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function LearningPlanCard({
  plan,
  expanded,
  onToggle,
}: LearningPlanCardProps) {
  const progress = plan.averageMenteeProgress

  return (
    <article className="learning-plan-card">
      <div className="learning-plan-card__main">
        <div className="learning-plan-card__heading">
          <div>
            <div className="learning-plan-card__title-row">
              <h3>{plan.title}</h3>
              <Tag type={getPlanTagType(plan.status)}>
                {plan.status}
              </Tag>
            </div>

            <p>{plan.description}</p>
          </div>
        </div>

        <div className="learning-plan-card__meta">
          <span>
            <strong>Cohort:</strong> {plan.cohortName}
          </span>

          <span>
            <strong>Facility:</strong> {plan.facility}
          </span>

          <span>
            <strong>Period:</strong>{' '}
            {formatDate(plan.startDate)} – {formatDate(plan.endDate)}
          </span>

          <span>
            <strong>Active mentees:</strong>{' '}
            {plan.menteesCount === null || plan.menteesCount === undefined
              ? 'Unavailable'
              : plan.menteesCount}
          </span>
        </div>

        <div className="learning-plan-card__progress">
          <div>
            <span>Average mentee learning progress</span>

            <strong>
              {progress === null || progress === undefined
                ? 'Unavailable'
                : `${progress}%`}
            </strong>
          </div>

          {progress !== null && progress !== undefined ? (
            <div
              className="learning-plan-card__progress-track"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${plan.title} average mentee learning progress`}
            >
              <span
                style={{
                  width: `${Math.max(0, Math.min(100, progress))}%`,
                }}
              />
            </div>
          ) : (
            <p className="learning-plan-card__progress-unavailable">
              No progress figure is currently available from the backend.
            </p>
          )}
        </div>

        <div className="learning-plan-card__footer">
          <span>
            {plan.modules.length} assigned modules · {plan.sessions.length}{' '}
            training sessions
          </span>

          <Button
            kind="ghost"
            size="sm"
            onClick={onToggle}
            aria-expanded={expanded}
          >
            {expanded ? 'Hide details' : 'View details'}
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="learning-plan-card__details">
          <LearningPlanModuleList
            modules={plan.modules}
            available={plan.modulesAvailable !== false}
          />

          <LearningPlanSessions
            sessions={plan.sessions}
            available={plan.sessionsAvailable !== false}
          />
        </div>
      )}
    </article>
  )
}

export default LearningPlanCard
