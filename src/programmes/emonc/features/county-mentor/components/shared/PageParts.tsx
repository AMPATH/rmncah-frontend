import type { ReactNode } from 'react'
import { Button, InlineNotification, ProgressBar, SkeletonText, Tag, Tile } from '@carbon/react'
import { Renew } from '@carbon/icons-react'

import { formatLabel } from './labels'

import '../../styles/county-mentor.scss'

// The parts every County Mentor page is built from.

interface PageHeaderProps {
  title: string
  description: string
  loading: boolean
  onRefresh: () => void
  // The main button of the page, e.g. "Add mentor".
  action?: ReactNode
}

export function PageHeader({ title, description, loading, onRefresh, action }: PageHeaderProps) {
  return (
    <header className="county-page__header">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="county-page__header-actions">
        <Button kind={action ? 'ghost' : 'tertiary'} size="md" renderIcon={Renew} disabled={loading} onClick={onRefresh}>
          {loading ? 'Loading...' : 'Refresh'}
        </Button>
        {action}
      </div>
    </header>
  )
}

// What to show while there is nothing to list: no county, an error, or still loading.
export function PageStatus({ assignmentId, error, hasData }: { assignmentId?: string | null; error: string; hasData: boolean }) {
  // Left out by pages that do not need a county assignment.
  if (assignmentId === null) {
    return (
      <InlineNotification
        kind="warning"
        lowContrast
        hideCloseButton
        title="No county assigned"
        subtitle="Your account has no active County Mentor role for a county. Ask the system administrator to add it."
      />
    )
  }
  if (error) {
    return (
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title={hasData ? 'The latest information could not be loaded' : 'The information could not be loaded'}
        subtitle={error}
      />
    )
  }
  if (hasData) return null
  return (
    <div className="county-page__panel county-page__panel--loading" role="status" aria-label="Loading">
      <SkeletonText heading width="30%" />
      <SkeletonText paragraph lineCount={6} />
    </div>
  )
}

export interface Stat {
  label: string
  value: string | number
  detail: string
}

export function StatTiles({ label, stats }: { label: string; stats: Stat[] }) {
  return (
    <section className="county-page__stats" aria-label={label}>
      {stats.map((stat) => (
        <Tile key={stat.label}>
          <span className="county-page__stat-label">{stat.label}</span>
          <strong>{typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}</strong>
          <span className="county-page__stat-detail">{stat.detail}</span>
        </Tile>
      ))}
    </section>
  )
}

const statusTags: Record<string, 'blue' | 'cyan' | 'gray' | 'green' | 'purple' | 'red'> = {
  ACTIVE: 'green',
  PASSED: 'green',
  COMPLETED: 'blue',
  RESPONDED: 'green',
  RESOLVED: 'green',
  APPROVED: 'green',
  CERTIFIED: 'green',
  SUBMITTED: 'blue',
  REPORTED: 'blue',
  UNDER_REVIEW: 'cyan',
  ACKNOWLEDGED: 'cyan',
  REQUESTED: 'cyan',
  IN_PROGRESS: 'purple',
  FAILED: 'red',
  REMOVED: 'red',
  CANCELLED: 'red',
  REJECTED: 'red',
  RETURNED: 'red',
  NOT_CERTIFIED: 'red',
}

export function StatusTag({ status }: { status: string }) {
  return <Tag type={statusTags[status] ?? 'gray'} size="sm">{formatLabel(status)}</Tag>
}

const priorityTags: Record<string, 'blue' | 'gray' | 'magenta' | 'red'> = {
  MEDIUM: 'blue',
  HIGH: 'magenta',
  CRITICAL: 'red',
}

export function PriorityTag({ priority }: { priority: string }) {
  return <Tag type={priorityTags[priority] ?? 'gray'} size="sm">{`${formatLabel(priority)} priority`}</Tag>
}

export function ProgressValue({ name, value }: { name: string; value: number | null }) {
  if (value === null) return <span className="county-page__muted">Not recorded</span>
  return (
    <span className="county-progress">
      <ProgressBar label={`Progress of ${name}`} hideLabel size="small" value={value} max={100} />
      <span>{value}%</span>
    </span>
  )
}
