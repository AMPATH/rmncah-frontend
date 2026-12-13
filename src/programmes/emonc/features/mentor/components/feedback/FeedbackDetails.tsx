import { Button, Tag } from '@carbon/react'
import { ArrowLeft } from '@carbon/icons-react'

import type {
  MentorFeedbackRecord,
  MentorFeedbackStatus,
} from '../../types/mentor-feedback.types'

interface FeedbackDetailsProps {
  feedback: MentorFeedbackRecord
  onBack: () => void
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

function formatCategory(category: string): string {
  return category
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '—'
  }

  return date.toLocaleDateString()
}

function FeedbackDetails({
  feedback,
  onBack,
}: FeedbackDetailsProps) {
  return (
    <section className="mentor-feedback-details">
      <div className="feedback-details-header">
        <Button
          kind="ghost"
          size="sm"
          renderIcon={ArrowLeft}
          onClick={onBack}
        >
          Back to feedback
        </Button>

        <Tag type={getStatusType(feedback.status)}>
          {formatStatus(feedback.status)}
        </Tag>
      </div>

      <div className="feedback-details-title">
        <div className="feedback-details-tags">
          <Tag type="outline">
            {formatCategory(feedback.category)}
          </Tag>
        </div>

        <h2>{feedback.subject}</h2>

        <p>
          {feedback.cohort?.name ?? 'Cohort unavailable'}
        </p>
      </div>

      <div className="feedback-details-information">
        <div>
          <span>Submission date</span>
          <strong>{formatDate(feedback.createdAt)}</strong>
        </div>

        <div>
          <span>Related cohort</span>
          <strong>{feedback.cohort?.name ?? '—'}</strong>
        </div>

        <div>
          <span>Training module</span>
          <strong>
            {feedback.trainingModule?.title ?? '—'}
          </strong>
        </div>

        <div>
          <span>Last updated</span>
          <strong>{formatDate(feedback.updatedAt)}</strong>
        </div>
      </div>

      <div className="feedback-details-section">
        <h3>Feedback description</h3>
        <p>{feedback.description}</p>
      </div>

      {feedback.response && (
        <div className="feedback-details-response">
          <h3>County Mentor/RH response</h3>

          <p>{feedback.response}</p>

          {feedback.reviewedAt && (
            <span className="feedback-details-response__date">
              Reviewed on {formatDate(feedback.reviewedAt)}
            </span>
          )}
        </div>
      )}

      {!feedback.response && (
        <div className="feedback-details-section">
          <h3>Review status</h3>

          <p>
            {feedback.status === 'SUBMITTED'
              ? 'Your feedback has been submitted and is awaiting review.'
              : feedback.status === 'UNDER_REVIEW'
                ? 'Your feedback is currently under review.'
                : feedback.status === 'CLOSED'
                  ? 'This feedback record has been closed.'
                  : 'No response has been recorded yet.'}
          </p>
        </div>
      )}
    </section>
  )
}

export default FeedbackDetails