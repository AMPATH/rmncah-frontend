import {
  Chat,
  CheckmarkFilled,
  Pending,
  WarningAlt,
} from '@carbon/icons-react'

import type {
  MentorFeedbackRecord,
} from '../../types/mentor-feedback.types'

interface FeedbackSummaryProps {
  feedback: MentorFeedbackRecord[]
}

function FeedbackSummary({
  feedback,
}: FeedbackSummaryProps) {
  const submitted = feedback.filter(
    (item) => item.status === 'SUBMITTED',
  )

  const underReview = feedback.filter(
    (item) => item.status === 'UNDER_REVIEW',
  )

  const responded = feedback.filter(
    (item) => item.status === 'RESPONDED',
  )

  const items = [
    {
      label: 'Total submissions',
      value: feedback.length,
      description: 'All feedback submitted by you',
      icon: Chat,
    },
    {
      label: 'Submitted',
      value: submitted.length,
      description: 'Awaiting review',
      icon: Pending,
    },
    {
      label: 'Under review',
      value: underReview.length,
      description: 'Currently being reviewed',
      icon: WarningAlt,
    },
    {
      label: 'Responded',
      value: responded.length,
      description: 'A response has been provided',
      icon: CheckmarkFilled,
    },
  ]

  return (
    <section className="mentor-feedback-summary">
      {items.map((item) => {
        const Icon = item.icon

        return (
          <article
            className="feedback-summary-card"
            key={item.label}
          >
            <div className="feedback-summary-card__top">
              <span>{item.label}</span>
              <Icon size={20} />
            </div>

            <strong>{item.value}</strong>

            <p>{item.description}</p>
          </article>
        )
      })}
    </section>
  )
}

export default FeedbackSummary