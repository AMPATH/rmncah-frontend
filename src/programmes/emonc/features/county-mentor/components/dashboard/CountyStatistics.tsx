import {
  Hospital,
  UserMultiple,
  User,
  ChartLine,
} from '@carbon/icons-react'

import type { CountyStatistic } from '../../types/county-mentor.types.ts'

interface CountyStatisticsProps {
  statistics: CountyStatistic[]
  loading?: boolean
  unavailable?: boolean
}

const statisticIcons = [User, UserMultiple, ChartLine, Hospital]

function CountyStatistics({
  statistics,
  loading = false,
  unavailable = false,
}: CountyStatisticsProps) {
  return (
    <section
      className="county-overview__statistics"
      aria-label="County mentorship statistics"
    >
      {statistics.map((statistic, index) => {
        const Icon = statisticIcons[index] ?? Hospital

        return (
          <article className="county-stat-card" key={statistic.id}>
            <div className="county-stat-card__top">
              <span>{statistic.label}</span>
              <span className="county-stat-card__icon">
                <Icon size={20} />
              </span>
            </div>

            <strong>
              {loading || unavailable || statistic.value === null
                ? '—'
                : `${statistic.value.toLocaleString()}${statistic.suffix ?? ''}`}
            </strong>
            <p>
              {unavailable
                ? 'Unavailable because county progress could not be loaded.'
                : loading
                  ? 'Loading county progress...'
                  : statistic.description}
            </p>
          </article>
        )
      })}
    </section>
  )
}

export default CountyStatistics
