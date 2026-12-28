import { useEffect, useState } from 'react'
import { InlineNotification, Modal, SkeletonText } from '@carbon/react'

import { getMenteeHistory } from '../../services/workflow.service.ts'
import type { HistoryEntry } from '../../services/workflow.service.ts'
import { StatusTag } from '../../features/county-mentor/components/shared/PageParts'

interface MenteeHistoryProps {
  menteeId: string
  menteeName: string
  onClose: () => void
}

function formatDate(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

// The milestones of one membership, in order, skipping the ones that did not happen.
function milestones(entry: HistoryEntry): string {
  return [
    entry.assignedAt && `Joined ${formatDate(entry.assignedAt)}`,
    entry.pausedAt && `paused ${formatDate(entry.pausedAt)}`,
    entry.resumedAt && `resumed ${formatDate(entry.resumedAt)}`,
    entry.transferredAt && `transferred ${formatDate(entry.transferredAt)}`,
    entry.completedAt && `completed ${formatDate(entry.completedAt)}`,
    entry.removedAt && `removed ${formatDate(entry.removedAt)}`,
  ]
    .filter(Boolean)
    .join(', ')
}

// Shows every cohort a mentee has been in, newest first, in a dialog.
function MenteeHistory({ menteeId, menteeName, onClose }: MenteeHistoryProps) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getMenteeHistory(menteeId)
      .then((list) => {
        if (!cancelled) setEntries(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'The history could not be loaded.')
      })
    return () => {
      cancelled = true
    }
  }, [menteeId])

  return (
    <Modal open passiveModal size="sm" modalLabel="Cohort history" modalHeading={menteeName} onRequestClose={onClose}>
      {/* The class carries the list styles, also on pages that do not use them. */}
      <div className="county-page">
        {error ? (
          <InlineNotification kind="error" lowContrast hideCloseButton title="The history could not be loaded" subtitle={error} />
        ) : entries === null ? (
          <SkeletonText paragraph lineCount={3} />
        ) : entries.length === 0 ? (
          <p>This mentee has not been in any cohort yet.</p>
        ) : (
          <ul className="county-page__list">
            {entries.map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong>{entry.cohortName}</strong> <StatusTag status={entry.status} />
                  <p>{[entry.facility, entry.mentor && `Mentor: ${entry.mentor}`].filter(Boolean).join(' · ')}</p>
                  <p>{milestones(entry)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}

export default MenteeHistory
