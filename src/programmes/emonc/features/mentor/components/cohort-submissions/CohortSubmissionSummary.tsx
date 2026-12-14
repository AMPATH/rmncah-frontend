
import {
  Document,
  CheckmarkFilled,
  Pending,
  Group,
} from '@carbon/icons-react'

import type {
  MentorCohortReportsResponse,
} from '../../services/mentor-cohort-report.service'

interface CohortSubmissionSummaryProps {
  summary: MentorCohortReportsResponse['summary']
}

function CohortSubmissionSummary({
  summary,
}: CohortSubmissionSummaryProps) {
  const items = [
    {
      label: 'Total cohorts',
      value: summary.totalCohorts,
      description: 'Cohorts assigned to you',
      icon: Document,
    },
    {
      label: 'Active cohorts',
      value: summary.activeCohorts,
      description: 'Currently active cohorts',
      icon: CheckmarkFilled,
    },
    {
      label: 'Completed cohorts',
      value: summary.completedCohorts,
      description: 'Cohorts marked as completed',
      icon: Pending,
    },
    {
      label: 'Total mentees',
      value: summary.totalMentees,
      description: 'Mentees across your cohorts',
      icon: Group,
    },
  ]

  return (
    <section className="cohort-submission-summary">
      {items.map((item) => {
        const Icon = item.icon

        return (
          <article className="submission-summary-card" key={item.label}>
            <div className="submission-summary-card__top">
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

export default CohortSubmissionSummary
