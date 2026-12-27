import { Tag } from '@carbon/react'
import { Link } from 'react-router'

import { NOT_STARTED_DAYS } from '../../services/mentor-dashboard.service.ts'
import type { MentorDashboardAttention } from '../../services/mentor-dashboard.service.ts'
import DashboardPanel from './DashboardPanel'

const SHOWN = 5

interface MenteeAttentionProps {
  items: MentorDashboardAttention[]
  available: boolean
}

function MenteeAttention({ items, available }: MenteeAttentionProps) {
  return (
    <DashboardPanel
      title="Mentees requiring attention"
      description={`Failed their latest quiz or exam, or started no module within ${NOT_STARTED_DAYS} days.`}
      count={available ? `${items.length} ${items.length === 1 ? 'mentee' : 'mentees'}` : undefined}
      viewAll={
        items.length > SHOWN ? { label: 'View all mentees', to: '/emonc/mentor/mentees' } : null
      }
    >
      {items.length === 0 ? (
        <p className="mentor-empty">
          {available ? 'No mentees need attention right now.' : 'Mentee progress could not be fully loaded.'}
        </p>
      ) : (
        <ul className="mentor-list">
          {items.slice(0, SHOWN).map((item) => (
            <li key={`${item.menteeId}-${item.cohortName}`}>
              <div className="mentor-list__top">
                <div>
                  <Link
                    className="cds--link"
                    to={`/emonc/mentor/mentees?mentee=${encodeURIComponent(item.menteeId)}`}
                  >
                    {item.menteeName}
                  </Link>
                  <p>{item.reason}</p>
                  <p>{item.cohortName}</p>
                </div>
                <Tag type={item.kind === 'failed' ? 'red' : 'gray'} size="sm">
                  {item.kind === 'failed' ? 'Failed attempt' : 'Not started'}
                </Tag>
              </div>
            </li>
          ))}
        </ul>
      )}
    </DashboardPanel>
  )
}

export default MenteeAttention
