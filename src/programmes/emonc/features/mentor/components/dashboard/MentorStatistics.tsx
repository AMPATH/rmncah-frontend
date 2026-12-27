import { Tile } from '@carbon/react'
import { Link } from 'react-router'

import type { MentorDashboardData } from '../../services/mentor-dashboard.service.ts'

function MentorStatistics({ dashboard }: { dashboard: MentorDashboardData }) {
  const statistics = [
    {
      label: 'Active cohorts',
      value: dashboard.activeCohorts,
      description: 'View my cohorts',
      to: '/emonc/mentor/cohorts',
    },
    {
      label: 'Active mentees',
      value: dashboard.menteesCount ?? '—',
      description: 'View mentee progress',
      to: '/emonc/mentor/mentees',
    },
    {
      label: 'Average learning progress',
      value: dashboard.averageProgress === null ? '—' : `${dashboard.averageProgress}%`,
      description: 'View progress by cohort',
      to: '/emonc/mentor/learning-plan',
    },
    {
      label: 'Current and upcoming sessions',
      value: dashboard.sessionsAvailable ? dashboard.sessions.length : '—',
      description: 'View learning plans',
      to: '/emonc/mentor/learning-plan',
    },
  ]

  return (
    <section className="mentor-statistics" aria-label="Mentorship statistics">
      {statistics.map((statistic) => (
        <Link className="mentor-statistics__link" to={statistic.to} key={statistic.label}>
          <Tile className="mentor-statistics__item">
            <span className="mentor-statistics__label">{statistic.label}</span>
            <strong className="mentor-statistics__value">{statistic.value}</strong>
            <span className="mentor-statistics__description">{statistic.description}</span>
          </Tile>
        </Link>
      ))}
    </section>
  )
}

export default MentorStatistics
