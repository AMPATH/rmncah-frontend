import { Button, Tag } from '@carbon/react'
import { ArrowRight } from '@carbon/icons-react'

import type {
  MentorFeedbackRecord,
  MentorFeedbackStatus,
} from '../../types/mentor-feedback.types'

interface FeedbackCardProps {
  feedback: MentorFeedbackRecord
  onView: (feedback: MentorFeedbackRecord) => void
}

function getStatusType(status: MentorFeedbackStatus) {
  switch (status) {
    case 'SUBMITTED':
      return 'warm-gray'
    case 'UNDER_REVIEW':
      return 'blue'
    case 'RESPONDED':
      return 'green'
    case 'CLOSED':
      return 'cool-gray'
    default:
      return 'gray'
  }
}

function formatStatus(status: MentorFeedbackStatus): string {
  switch (status) {
    case 'SUBMITTED':
      return 'Submitted'
    case 'UNDER_REVIEW':
      return 'Under review'
    case 'RESPONDED':
      return 'Responded'
    case 'CLOSED':
      return 'Closed'
    default:
      return status
  }
}

function formatCategory(category: string): string {
  return category
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function formatDate(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '—'
  }

  return date.toLocaleDateString()
}

function FeedbackCard({
  feedback,
  onView,
}: FeedbackCardProps) {
  return (
    <article className="mentor-feedback-card">
      <div className="mentor-feedback-card__main">
        <div className="mentor-feedback-card__heading">
          <div>
            <div className="mentor-feedback-card__tags">
              <Tag type={getStatusType(feedback.status)}>
                {formatStatus(feedback.status)}
              </Tag>

              <Tag type="outline">
                {formatCategory(feedback.category)}
              </Tag>
            </div>

            <h3>{feedback.subject}</h3>

            <p className="mentor-feedback-card__description">
              {feedback.description}
            </p>
          </div>
        </div>

        <div className="mentor-feedback-card__metadata">
          <span>
            <strong>Cohort:</strong>{' '}
            {feedback.cohort?.name ?? '—'}
          </span>

          <span>
            <strong>Training module:</strong>{' '}
            {feedback.trainingModule?.title ?? '—'}
          </span>

          <span>
            <strong>Submitted:</strong>{' '}
            {formatDate(feedback.createdAt)}
          </span>
        </div>
      </div>

      <div className="mentor-feedback-card__action">
        <Button
          kind="ghost"
          size="sm"
          renderIcon={ArrowRight}
          onClick={() => onView(feedback)}
        >
          View details
        </Button>
      </div>
    </article>
  )
}

export default FeedbackCard