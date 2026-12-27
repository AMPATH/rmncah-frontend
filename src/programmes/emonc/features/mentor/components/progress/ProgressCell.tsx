import { ProgressBar, Tag } from '@carbon/react'

import type { MentorProgressStatus } from '../../types/mentor.types'

import '../../styles/mentor-progress.scss'

// A percentage with its bar, or a short text when there is no figure.
export function ProgressCell({
  value,
  label,
  emptyText = 'Unavailable',
}: {
  value: number | null | undefined
  label: string
  emptyText?: string
}) {
  if (value === null || value === undefined) {
    return <span className="mentee-progress-value__empty">{emptyText}</span>
  }

  return (
    <div className="mentee-progress-value">
      <ProgressBar label={label} hideLabel size="small" value={value} max={100} />
      <strong>{value}%</strong>
    </div>
  )
}

export function ProgressStatusTag({
  status,
  emptyText = 'Unavailable',
}: {
  status: MentorProgressStatus | null
  emptyText?: string
}) {
  const type = status === 'Completed' ? 'green' : status === 'In progress' ? 'blue' : 'gray'
  return (
    <Tag type={type} size="sm">
      {status ?? emptyText}
    </Tag>
  )
}
