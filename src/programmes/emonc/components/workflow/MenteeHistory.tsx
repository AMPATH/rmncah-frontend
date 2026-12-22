import { useEffect, useState } from 'react'

import { getMenteeHistory } from '../../services/workflow.service.ts'
import type { HistoryEntry } from '../../services/workflow.service.ts'

import '../../styles/workflow.scss'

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
    <div className="wf-overlay" role="presentation">
      <div className="wf-dialog" role="dialog" aria-modal="true" aria-labelledby="mentee-history-heading">
        <h3 id="mentee-history-heading">Cohort history: {menteeName}</h3>
        {error ? (
          <p className="wf-notice wf-notice--error" role="alert">
            {error}
          </p>
        ) : entries === null ? (
          <p className="wf-state">Loading history...</p>
        ) : entries.length === 0 ? (
          <p className="wf-empty">This mentee has not been in any cohort yet.</p>
        ) : (
          <ul className="wf-list">
            {entries.map((entry) => (
              <li key={entry.id} className="wf-item">
                <div className="wf-item-head">
                  <strong>{entry.cohortName}</strong>
                  <span className={`wf-badge wf-badge--${entry.status.toLowerCase()}`}>
                    {entry.status.charAt(0) + entry.status.slice(1).toLowerCase()}
                  </span>
                </div>
                <span className="wf-meta">
                  {[entry.facility, entry.mentor && `Mentor: ${entry.mentor}`].filter(Boolean).join(' · ')}
                </span>
                <p>{milestones(entry)}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="wf-dialog-actions">
          <button type="button" className="wf-button wf-button--primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

export default MenteeHistory
