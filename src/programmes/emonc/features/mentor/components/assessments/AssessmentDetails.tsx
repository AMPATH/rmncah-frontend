
import { Button, Tag } from '@carbon/react'

import type { MentorMenteeProgress } from '../../services/mentor-mentee-progress.service.ts'

interface AssessmentDetailsProps {
  assessment: MentorMenteeProgress
  onClose: () => void
}

function formatDate(value: string | null): string {
  if (!value) return '—'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-GB')
}

function getStatusType(status: MentorMenteeProgress['status']) {
  switch (status) {
    case 'Completed':
      return 'green'
    case 'In progress':
      return 'blue'
    case 'Not started':
      return 'purple'
    default:
      return 'gray'
  }
}

export default function AssessmentDetails({
  assessment,
  onClose,
}: AssessmentDetailsProps) {
  return (
    <section className="assessment-details">
      <div className="assessment-details__header">
        <div>
          <span className="assessment-details__eyebrow">
            MENTEE LEARNING PROGRESS
          </span>
          <h2>{assessment.menteeName}</h2>
          <p>{assessment.cohortName}</p>
        </div>

        <Button kind="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>

      <div className="assessment-details__tags">
        {assessment.status ? (
          <Tag type={getStatusType(assessment.status)}>
            {assessment.status}
          </Tag>
        ) : (
          <Tag type="gray">No progress recorded</Tag>
        )}

        <Tag type="blue">
          {assessment.progressPercentage === null
            ? 'Progress unavailable'
            : `${assessment.progressPercentage}%`}
        </Tag>
      </div>

      <div className="assessment-details__grid">
        <div>
          <span>Mentee</span>
          <strong>{assessment.menteeName}</strong>
        </div>

        <div>
          <span>Email</span>
          <strong>{assessment.email || '—'}</strong>
        </div>

        <div>
          <span>Cohort</span>
          <strong>{assessment.cohortName}</strong>
        </div>

        <div>
          <span>Facility</span>
          <strong>{assessment.facility ?? '—'}</strong>
        </div>

        <div>
          <span>Assignment</span>
          <strong>
            {assessment.assignmentId ?? 'No progress record'}
          </strong>
        </div>

        <div>
          <span>Progress</span>
          <strong>
            {assessment.progressPercentage === null
              ? '—'
              : `${assessment.progressPercentage}%`}
          </strong>
        </div>

        <div>
          <span>Started</span>
          <strong>{formatDate(assessment.startedAt)}</strong>
        </div>

        <div>
          <span>Completed</span>
          <strong>{formatDate(assessment.completedAt)}</strong>
        </div>

        <div>
          <span>Last updated</span>
          <strong>{formatDate(assessment.lastUpdated)}</strong>
        </div>
      </div>

      <div className="assessment-details__footer">
        <Button kind="secondary" onClick={onClose}>
          Close details
        </Button>
      </div>
    </section>
  )
}
