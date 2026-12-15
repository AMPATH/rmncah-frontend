
import type { MentorDashboardCohort } from '../../services/mentor-dashboard.service.ts'

interface CohortProgressProps {
  cohorts: MentorDashboardCohort[]
}

function CohortProgress({ cohorts }: CohortProgressProps) {
  return (
    <section className="mentor-panel mentor-cohort-progress">
      <div className="mentor-panel__heading">
        <div>
          <h2>My cohorts</h2>
          <p>All mentorship cohorts assigned to you.</p>
        </div>

        <span className="mentor-panel__count">
          {cohorts.length} {cohorts.length === 1 ? 'cohort' : 'cohorts'}
        </span>
      </div>

      {cohorts.length === 0 ? (
        <div className="mentor-empty">
          No mentorship cohorts have been assigned to you yet.
        </div>
      ) : (
        <div className="mentor-cohort-list">
          {cohorts.map((cohort) => {
            const statusClass = cohort.status.trim().toLowerCase()

            return (
              <article className="mentor-cohort" key={cohort.id}>
                <div className="mentor-cohort__top">
                  <div>
                    <h3>{cohort.name}</h3>
                    <span>
                      {cohort.facility ?? 'Facility not available'}
                    </span>
                  </div>

                  <div className="mentor-cohort__status-group">
                    <span
                      className={`mentor-cohort__status mentor-cohort__status--${statusClass}`}
                    >
                      {cohort.status}
                    </span>

                    <strong>
                      {cohort.progress === null
                        ? '—'
                        : `${cohort.progress}%`}
                    </strong>
                  </div>
                </div>

                {cohort.progress !== null && (
                  <div
                    className="mentor-progress"
                    role="progressbar"
                    aria-label={`${cohort.name} learning progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={cohort.progress}
                  >
                    <div
                      className="mentor-progress__fill"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(0, cohort.progress),
                        )}%`,
                      }}
                    />
                  </div>
                )}

                <div className="mentor-cohort__summary">
                  <span>
                    <strong>{cohort.completedCount ?? '—'}</strong>{' '}
                    mentees with completed learning
                  </span>

                  <span>
                    <strong>{cohort.inProgressCount ?? '—'}</strong>{' '}
                    mentees with learning in progress
                  </span>
                </div>

                <div className="mentor-cohort__footer">
                  {cohort.menteesCount === null
                    ? 'Mentee count unavailable'
                    : `${cohort.menteesCount} active mentees`}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default CohortProgress
