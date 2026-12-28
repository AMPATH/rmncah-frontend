import { Tag } from '@carbon/react'
import { Link } from 'react-router'

import type { MentorDashboardActivity } from '../../services/mentor-dashboard.service.ts'
import DashboardPanel from './DashboardPanel'

const SHOWN = 5

const TAGS = {
  passed: { type: 'green', label: 'Passed' },
  failed: { type: 'red', label: 'Failed' },
  completed: { type: 'blue', label: 'Module completed' },
} as const

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

interface RecentActivityProps {
  items: MentorDashboardActivity[]
  available: boolean
}

function RecentActivity({ items, available }: RecentActivityProps) {
  return (
    <DashboardPanel
      title="Recent activity"
      description="Your mentees' latest quiz and exam results and completed modules."
    >
      {items.length === 0 ? (
        <p className="mentor-empty">
          {available ? 'No activity yet.' : 'Activity could not be fully loaded.'}
        </p>
      ) : (
        <ul className="mentor-list">
          {items.slice(0, SHOWN).map((item) => (
            <li key={item.id}>
              <div className="mentor-list__top">
                <div>
                  <p className="mentor-list__text">
                    <Link
                      className="cds--link"
                      to={`/emonc/mentor/mentees?mentee=${encodeURIComponent(item.menteeId)}`}
                    >
                      {item.menteeName}
                    </Link>{' '}
                    {item.text}
                  </p>
                  <p>{formatDate(item.date)}</p>
                </div>
                <Tag type={TAGS[item.kind].type} size="sm">
                  {TAGS[item.kind].label}
                </Tag>
              </div>
            </li>
          ))}
        </ul>
      )}
    </DashboardPanel>
  )
}

export default RecentActivity
