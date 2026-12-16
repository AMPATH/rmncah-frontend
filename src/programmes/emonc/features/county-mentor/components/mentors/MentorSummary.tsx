
import {
  UserMultiple,
  Group,
  UserFollow,
  Activity,
  CheckmarkFilled,
} from '@carbon/icons-react'

import type {
  CountyMentorRecord,
} from '../../services/county-mentors.api.ts'

interface MentorSummaryProps {
  mentors: CountyMentorRecord[]
}

export default function MentorSummary({
  mentors,
}: MentorSummaryProps) {
  const totalMentors = mentors.length

  const totalActiveCohorts = mentors.reduce(
    (total, mentor) => total + mentor.activeCohorts,
    0,
  )

  const totalCompletedCohorts = mentors.reduce(
    (total, mentor) => total + mentor.completedCohorts,
    0,
  )

  const totalMentees = mentors.reduce(
    (total, mentor) => total + mentor.totalMentees,
    0,
  )

  const totalAssessmentAttempts = mentors.reduce(
    (total, mentor) => total + mentor.totalAssessmentAttempts,
    0,
  )

  const summaryItems = [
    {
      label: 'Mentors represented',
      value: totalMentors,
      description: 'Mentors linked to county cohorts',
      icon: UserMultiple,
    },
    {
      label: 'Active cohorts',
      value: totalActiveCohorts,
      description: 'Currently active assignments',
      icon: Group,
    },
    {
      label: 'Completed cohorts',
      value: totalCompletedCohorts,
      description: 'Completed assignments',
      icon: CheckmarkFilled,
    },
    {
      label: 'Mentees assigned',
      value: totalMentees,
      description: 'Across represented mentors',
      icon: UserFollow,
    },
    {
      label: 'Assessment attempts',
      value: totalAssessmentAttempts,
      description: 'Recorded assessment attempts',
      icon: Activity,
    },
  ]

  return (
    <section className="county-mentor-summary">
      {summaryItems.map((item) => {
        const Icon = item.icon

        return (
          <article
            className="county-mentor-summary__card"
            key={item.label}
          >
            <div className="county-mentor-summary__icon">
              <Icon size={20} />
            </div>

            <div className="county-mentor-summary__content">
              <span>{item.label}</span>
              <strong>{item.value.toLocaleString()}</strong>
              <small>{item.description}</small>
            </div>
          </article>
        )
      })}
    </section>
  )
}
