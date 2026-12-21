import type { MentorCohort } from '../../types/mentor.types.ts'

interface CohortTableProps {
  cohorts: MentorCohort[]
  onViewCohort: (cohort: MentorCohort) => void
}

function CohortTable({
  cohorts,
  onViewCohort,
}: CohortTableProps) {
  function formatDate(date: string | null) {
    if (!date) return 'Unavailable'

    const dateKey = date.slice(0, 10)

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return 'Unavailable'
    }

    const parts = dateKey.split('-').map(Number)

    if (
      parts[0] < 1 ||
      parts[1] < 1 ||
      parts[1] > 12 ||
      parts[2] < 1 ||
      parts[2] > 31
    ) {
      return 'Unavailable'
    }

    const parsed = new Date(parts[0], parts[1] - 1, parts[2])

    if (
      parsed.getFullYear() !== parts[0] ||
      parsed.getMonth() !== parts[1] - 1 ||
      parsed.getDate() !== parts[2]
    ) {
      return 'Unavailable'
    }

    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parsed)
  }

  return (
    <div className="mentor-cohort-table-wrapper">
      <table className="mentor-cohort-table">
        <thead>
          <tr>
            <th scope="col">Cohort</th>
            <th scope="col">Facility</th>
            <th scope="col">Mentees</th>
            <th scope="col">Progress</th>
            <th scope="col">Status</th>
            <th scope="col">Start date</th>
            <th scope="col">Action</th>
          </tr>
        </thead>

        <tbody>
          {cohorts.map((cohort) => (
            <tr key={cohort.id}>
              <td>
                <strong className="mentor-cohort-table__name">
                  {cohort.name}
                </strong>
                <span className="mentor-cohort-table__id">
                  {cohort.id}
                </span>
              </td>

              <td>{cohort.facility ?? 'Unavailable'}</td>

              <td>{cohort.menteesCount ?? 'Unavailable'}</td>

              <td>
                {cohort.progress === null
                  ? 'Unavailable'
                  : (
                    <div className="mentor-cohort-table__progress">
                      <div className="mentor-cohort-table__progress-track">
                        <div
                          className="mentor-cohort-table__progress-fill"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(0, cohort.progress),
                            )}%`,
                          }}
                        />
                      </div>

                      <span>{cohort.progress}%</span>
                    </div>
                  )}
              </td>

              <td>
                <span
                  className={`mentor-cohort-status mentor-cohort-status--${cohort.status.toLowerCase()}`}
                >
                  {cohort.status}
                </span>
              </td>

              <td>{formatDate(cohort.startDate)}</td>

              <td>
                <button
                  type="button"
                  className="mentor-cohort-table__view"
                  onClick={() => onViewCohort(cohort)}
                >
                  View details
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {cohorts.length === 0 && (
        <div className="mentor-cohort-table__empty">
          <strong>No cohorts found</strong>
          <p>
            Try changing your search or status filter.
          </p>
        </div>
      )}
    </div>
  )
}

export default CohortTable