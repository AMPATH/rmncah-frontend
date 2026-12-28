import { Tag } from '@carbon/react'
import { Link } from 'react-router'

import type { MentorDashboardCohort } from '../../services/mentor-dashboard.service.ts'
import { ProgressCell } from '../progress/ProgressCell'
import DashboardPanel from './DashboardPanel'

const SHOWN = 5

function statusTagType(status: string) {
  if (status === 'Active') return 'blue'
  if (status === 'Completed') return 'green'
  if (status === 'Cancelled') return 'red'
  return 'gray'
}

function CohortProgress({ cohorts }: { cohorts: MentorDashboardCohort[] }) {
  return (
    <DashboardPanel
      title="My cohorts"
      description="Average progress of the active mentees in each cohort."
      count={`${cohorts.length} ${cohorts.length === 1 ? 'cohort' : 'cohorts'}`}
      viewAll={
        cohorts.length > SHOWN
          ? { label: `View all ${cohorts.length} cohorts`, to: '/emonc/mentor/cohorts' }
          : null
      }
    >
      {cohorts.length === 0 ? (
        <p className="mentor-empty">You have no cohorts yet. Create one from My Cohorts.</p>
      ) : (
        <ul className="mentor-list">
          {cohorts.slice(0, SHOWN).map((cohort) => (
            <li className="mentor-cohort" key={cohort.id}>
              <div className="mentor-list__top">
                <div>
                  <Link
                    className="cds--link"
                    to={`/emonc/mentor/learning-plan?cohort=${encodeURIComponent(cohort.id)}`}
                  >
                    {cohort.name}
                  </Link>
                  <p>
                    {cohort.facility ?? 'Facility unavailable'}
                    {cohort.menteesCount !== null &&
                      ` · ${cohort.menteesCount} active ${cohort.menteesCount === 1 ? 'mentee' : 'mentees'}`}
                  </p>
                </div>
                <Tag type={statusTagType(cohort.status)} size="sm">
                  {cohort.status}
                </Tag>
              </div>
              <ProgressCell
                value={cohort.progress}
                label={`Average progress in ${cohort.name}`}
                emptyText={cohort.progressAvailable ? 'No progress recorded yet' : 'Progress unavailable'}
              />
              {cohort.progress !== null && (
                <p>
                  {cohort.completedCount} completed · {cohort.inProgressCount} in progress ·{' '}
                  {cohort.notStartedCount} not started
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </DashboardPanel>
  )
}

export default CohortProgress
