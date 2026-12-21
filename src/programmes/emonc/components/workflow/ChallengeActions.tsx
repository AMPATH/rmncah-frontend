import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import { createChallengeAction, getChallengeActions, reviewChallengeAction } from '../../services/workflow.service.ts'
import type { ChallengeAction } from '../../services/workflow.service.ts'

import '../../styles/workflow.scss'

export interface ActionAssignee {
  id: string
  name: string
}

interface ChallengeActionsProps {
  challengeId: string
  // People the action can be given to, e.g. whoever reported the challenge.
  assignees: ActionAssignee[]
  assignmentId: string | null
  canAdd: boolean
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Not started',
  IN_PROGRESS: 'In progress',
  SUBMITTED_FOR_REVIEW: 'Waiting for your review',
  NEEDS_REVISION: 'Sent back',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

// County Mentor / RH: follow-up actions on a challenge, given to someone and then reviewed.
function ChallengeActions({ challengeId, assignees, assignmentId, canAdd }: ChallengeActionsProps) {
  const [actions, setActions] = useState<ChallengeAction[] | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [form, setForm] = useState({ assignedToId: assignees[0]?.id ?? '', title: '', description: '', expectedOutcome: '', dueDate: '' })
  const [reviewing, setReviewing] = useState<{ action: ChallengeAction; status: 'COMPLETED' | 'NEEDS_REVISION'; notes: string } | null>(null)

  const load = useCallback(async () => {
    setActions(await getChallengeActions(challengeId, assignmentId))
    setError('')
  }, [challengeId, assignmentId])

  useEffect(() => {
    let cancelled = false
    getChallengeActions(challengeId, assignmentId)
      .then((list) => {
        if (!cancelled) setActions(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'The actions could not be loaded.')
      })
    return () => {
      cancelled = true
    }
  }, [challengeId, assignmentId])

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (form.dueDate < today()) {
      setFormError('The due date cannot be in the past.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await createChallengeAction({ challengeId, ...form }, assignmentId)
      setMessage('Action given.')
      setAdding(false)
      setForm({ assignedToId: assignees[0]?.id ?? '', title: '', description: '', expectedOutcome: '', dueDate: '' })
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'The action could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function handleReview() {
    if (!reviewing) return
    if (reviewing.status === 'NEEDS_REVISION' && !reviewing.notes.trim()) {
      setFormError('Say what still needs to be done.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await reviewChallengeAction(reviewing.action.id, reviewing.status, reviewing.notes, assignmentId)
      setMessage(reviewing.status === 'COMPLETED' ? 'Action marked as completed.' : 'Action sent back for more work.')
      setReviewing(null)
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'The review could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="wf-block" aria-labelledby={`challenge-actions-${challengeId}`}>
      <div className="wf-heading">
        <div>
          <h3 id={`challenge-actions-${challengeId}`}>Follow-up actions</h3>
          <p>Tasks given to resolve this challenge. Review each one when it is handed in.</p>
        </div>
        {canAdd && assignees.length > 0 && !adding && (
          <button
            type="button"
            className="wf-button wf-button--primary"
            onClick={() => {
              setFormError('')
              setAdding(true)
            }}
          >
            Give an action
          </button>
        )}
      </div>

      {message && (
        <p className="wf-notice wf-notice--success" role="status">
          {message}
        </p>
      )}

      {adding && (
        <form className="wf-item" onSubmit={handleAdd} aria-label="New action">
          {formError && (
            <p className="wf-notice wf-notice--error" role="alert">
              {formError}
            </p>
          )}
          <div className="wf-grid">
            <label>
              Give to
              <select value={form.assignedToId} onChange={(event) => setForm({ ...form, assignedToId: event.target.value })} required>
                {assignees.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Due date
              <input type="date" min={today()} value={form.dueDate} required onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
            </label>
            <label className="wf-full">
              Title
              <input maxLength={200} value={form.title} required onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </label>
            <label className="wf-full">
              What needs to be done
              <textarea rows={3} value={form.description} required onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </label>
            <label className="wf-full">
              Expected outcome (optional)
              <textarea rows={2} value={form.expectedOutcome} onChange={(event) => setForm({ ...form, expectedOutcome: event.target.value })} />
            </label>
          </div>
          <div className="wf-dialog-actions">
            <button type="button" className="wf-button" disabled={saving} onClick={() => setAdding(false)}>
              Cancel
            </button>
            <button type="submit" className="wf-button wf-button--primary" disabled={saving}>
              {saving ? 'Saving...' : 'Give action'}
            </button>
          </div>
        </form>
      )}

      {error ? (
        <p className="wf-notice wf-notice--error" role="alert">
          {error}
        </p>
      ) : actions === null ? (
        <p className="wf-state">Loading actions...</p>
      ) : actions.length === 0 ? (
        <p className="wf-empty">No actions given yet.</p>
      ) : (
        <ul className="wf-list">
          {actions.map((action) => (
            <li key={action.id} className="wf-item" aria-label={action.title}>
              <div className="wf-item-head">
                <div>
                  <strong>{action.title}</strong>
                  <span className="wf-meta">
                    {[action.assignedTo && `For ${action.assignedTo}`, action.dueDate && `due ${formatDate(action.dueDate)}`].filter(Boolean).join(', ')}
                  </span>
                </div>
                <span className={`wf-badge wf-badge--${action.status.toLowerCase()}`}>{STATUS_LABEL[action.status] ?? action.status}</span>
              </div>
              <p>{action.description}</p>
              {action.submissionNotes && (
                <p>
                  <strong>Handed in:</strong> {action.submissionNotes}
                </p>
              )}
              {action.reviewNotes && (
                <p>
                  <strong>Your notes:</strong> {action.reviewNotes}
                </p>
              )}
              {action.status === 'SUBMITTED_FOR_REVIEW' && (
                <div className="wf-actions" style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="wf-button wf-button--primary"
                    onClick={() => {
                      setFormError('')
                      setReviewing({ action, status: 'COMPLETED', notes: '' })
                    }}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="wf-button wf-button--danger"
                    onClick={() => {
                      setFormError('')
                      setReviewing({ action, status: 'NEEDS_REVISION', notes: '' })
                    }}
                  >
                    Send back
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {reviewing && (
        <div className="wf-overlay" role="presentation">
          <div className="wf-dialog" role="dialog" aria-modal="true" aria-labelledby="action-review-heading">
            <h3 id="action-review-heading">
              {reviewing.status === 'COMPLETED' ? 'Accept' : 'Send back'} "{reviewing.action.title}"
            </h3>
            {formError && (
              <p className="wf-notice wf-notice--error" role="alert">
                {formError}
              </p>
            )}
            <label className="wf-field">
              {reviewing.status === 'COMPLETED' ? 'Notes (optional)' : 'What still needs to be done'}
              <textarea rows={3} value={reviewing.notes} onChange={(event) => setReviewing({ ...reviewing, notes: event.target.value })} />
            </label>
            <div className="wf-dialog-actions">
              <button type="button" className="wf-button" disabled={saving} onClick={() => setReviewing(null)}>
                Go back
              </button>
              <button type="button" className="wf-button wf-button--primary" disabled={saving} onClick={() => void handleReview()}>
                {saving ? 'Saving...' : reviewing.status === 'COMPLETED' ? 'Accept action' : 'Send back'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default ChallengeActions
