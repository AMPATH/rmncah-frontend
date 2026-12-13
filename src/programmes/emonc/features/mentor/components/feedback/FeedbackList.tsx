import type {
  MentorFeedbackRecord,
} from '../../types/mentor-feedback.types'

import FeedbackCard from './FeedbackCard'

interface FeedbackListProps {
  feedback: MentorFeedbackRecord[]
  hasRecords: boolean
  onView: (feedback: MentorFeedbackRecord) => void
}

function FeedbackList({
  feedback,
  hasRecords,
  onView,
}: FeedbackListProps) {
  if (feedback.length === 0) {
    return (
      <div className="mentor-feedback-empty">
        <h3>
          {hasRecords
            ? 'No matching feedback'
            : 'No feedback submissions'}
        </h3>

        <p>
          {hasRecords
            ? 'Try adjusting your search or selected filters.'
            : 'Feedback submissions will appear here when they are available.'}
        </p>
      </div>
    )
  }

  return (
    <div className="mentor-feedback-list">
      {feedback.map((item) => (
        <FeedbackCard
          key={item.id}
          feedback={item}
          onView={onView}
        />
      ))}
    </div>
  )
}

export default FeedbackList