
import type {
  ProgramLeadOverviewStatistics,
} from '../../types/program-lead.types.ts'

interface ModuleStatusOverviewProps {
  statistics: ProgramLeadOverviewStatistics
}

function ModuleStatusOverview({
  statistics,
}: ModuleStatusOverviewProps) {
  const statuses = [
    {
      label: 'Published',
      count: statistics.publishedModules,
      className: 'completed',
    },
    {
      label: 'Draft',
      count: statistics.draftModules,
      className: 'draft',
    },
  ]

  const total = statistics.totalModules

  return (
    <section className="program-panel module-status">
      <div className="program-panel__header">
        <div>
          <h2>Module Status</h2>
          <p>Publication status of EmONC training modules</p>
        </div>

        <span className="module-status__total">
          {total ?? '—'} modules
        </span>
      </div>

      {total === null ? (
        <p className="program-dashboard__empty">
          Module status information is currently unavailable.
        </p>
      ) : (
        <>
          <div className="module-status__bar">
            {statuses.map((status) => (
              <div
                key={status.label}
                className={`module-status__segment module-status__segment--${status.className}`}
                style={{
                  width: `${
                    total > 0 && status.count !== null
                      ? (status.count / total) * 100
                      : 0
                  }%`,
                }}
              />
            ))}
          </div>

          <div className="module-status__legend">
            {statuses.map((status) => (
              <div
                className="module-status__legend-item"
                key={status.label}
              >
                <span
                  className={`module-status__dot module-status__dot--${status.className}`}
                />

                <span>{status.label}</span>

                <strong>{status.count ?? '—'}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

export default ModuleStatusOverview
