import type { MentorCohort } from '../../types/mentor.types.ts'

interface CohortSummaryProps {
  cohorts: MentorCohort[]
}

function CohortSummary({ cohorts }: CohortSummaryProps) {
  const totalCohorts = cohorts.length

  const activeCohorts = cohorts.filter(
    (cohort) => cohort.status === 'Active',
  ).length

  const activeMemberships = cohorts.every(
    (cohort) => cohort.menteesCount !== null,
  )
    ? cohorts.reduce(
        (total, cohort) => total + (cohort.menteesCount ?? 0),
        0,
      )
    : null

  const summaryItems = [
    {
      label: 'Total cohorts',
      value: totalCohorts,
    },
    {
      label: 'Active cohorts',
      value: activeCohorts,
    },
    {
      label: 'Active cohort memberships',
      value: activeMemberships ?? 'Unavailable',
    },
  ]

  return (
    <section
      className="mentor-cohort-summary"
      aria-label="Cohort summary"
    >
      {summaryItems.map((item) => (
        <article
          className="mentor-cohort-summary__item"
          key={item.label}
        >
          <span>{item.label}</span>

          <strong>{item.value}</strong>
        </article>
      ))}
    </section>
  )
}

export default CohortSummary
