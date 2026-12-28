import { Tag } from '@carbon/react'
import { Link } from 'react-router'

import type { MentorDashboardSession } from '../../services/mentor-dashboard.service.ts'
import DashboardPanel from './DashboardPanel'

const SHOWN = 5

// "Mon 4 Jan, 09:00"
function formatStart(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', options).format(date)
  return `${part({ weekday: 'short' })} ${part({ day: 'numeric', month: 'short' })}, ${part({ hour: '2-digit', minute: '2-digit' })}`
}

interface UpcomingSessionsProps {
  sessions: MentorDashboardSession[]
  available: boolean
}

function UpcomingSessions({ sessions, available }: UpcomingSessionsProps) {
  return (
    <DashboardPanel
      title="Training sessions"
      description="Sessions happening now and coming up next."
      count={available ? `${sessions.length} scheduled` : undefined}
      viewAll={
        sessions.length > SHOWN
          ? { label: 'View all in learning plans', to: '/emonc/mentor/learning-plan' }
          : null
      }
    >
      {sessions.length === 0 ? (
        <p className="mentor-empty">
          {available ? 'No sessions are scheduled.' : 'Sessions could not be loaded.'}
        </p>
      ) : (
        <ul className="mentor-list">
          {sessions.slice(0, SHOWN).map((session) => (
            <li key={session.id}>
              <div className="mentor-list__top">
                <div>
                  <Link
                    className="cds--link"
                    to={`/emonc/mentor/learning-plan?cohort=${encodeURIComponent(session.cohortId)}`}
                  >
                    {session.title}
                  </Link>
                  <p>
                    <strong>{formatStart(session.start)}</strong> · {session.sessionType}
                  </p>
                  <p>
                    {session.cohort} · {session.location ?? 'Venue not provided'}
                  </p>
                </div>
                {session.inProgress && (
                  <Tag type="blue" size="sm">
                    In progress
                  </Tag>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </DashboardPanel>
  )
}

export default UpcomingSessions
