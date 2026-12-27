import type { ReactNode } from 'react'
import { Tile } from '@carbon/react'
import { Link } from 'react-router'

interface DashboardPanelProps {
  title: string
  description: string
  count?: string
  // Shown under the list when it has more items than the page shows.
  viewAll?: { label: string; to: string } | null
  children: ReactNode
}

function DashboardPanel({ title, description, count, viewAll, children }: DashboardPanelProps) {
  return (
    <section aria-label={title}>
      <Tile className="mentor-panel">
        <div className="mentor-panel__heading">
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          {count && <span className="mentor-panel__count">{count}</span>}
        </div>
        {children}
        {viewAll && (
          <Link className="cds--link mentor-panel__more" to={viewAll.to}>
            {viewAll.label}
          </Link>
        )}
      </Tile>
    </section>
  )
}

export default DashboardPanel
