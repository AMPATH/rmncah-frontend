import { useCallback, useEffect, useState } from 'react'
import { Button, InlineNotification, Modal, Select, SelectItem, SkeletonText, Stack, Tag, TextArea, TextInput } from '@carbon/react'

import { createChallengeAction, getChallengeActions, reviewChallengeAction } from '../../services/workflow.service.ts'
import type { ChallengeAction } from '../../services/workflow.service.ts'

import '../../features/county-mentor/styles/county-mentor.scss'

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
  // Called after an action is accepted or sent back.
  onReviewed?: () => void
}

const STATUS_TAG: Record<string, 'blue' | 'gray' | 'green' | 'purple' | 'red'> = {
  IN_PROGRESS: 'purple',
  SUBMITTED_FOR_REVIEW: 'red',
  NEEDS_REVISION: 'blue',
  COMPLETED: 'green',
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
function ChallengeActions({ challengeId, assignees, assignmentId, canAdd, onReviewed }: ChallengeActionsProps) {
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

  async function handleAdd() {
    if (!form.title.trim() || !form.description.trim() || !form.dueDate) {
      setFormError('Fill in the title, what needs to be done and the due date.')
      return
    }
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
      onReviewed?.()
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'The review could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  function openReview(action: ChallengeAction, status: 'COMPLETED' | 'NEEDS_REVISION') {
    setFormError('')
    setReviewing({ action, status, notes: '' })
  }

  const accepting = reviewing?.status === 'COMPLETED'
  const errorNotice = formError && (
    <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={formError} />
  )

  return (
    <section className="county-page__section" aria-label="Follow-up actions">
      <div className="county-page__section-header">
        <div>
          <h2>Follow-up actions</h2>
          <p className="county-page__muted">Tasks to resolve this challenge. Check each one when it is handed in.</p>
        </div>
        {canAdd && assignees.length > 0 && (
          <Button
            kind="tertiary"
            size="md"
            onClick={() => {
              setFormError('')
              setAdding(true)
            }}
          >
            Give an action
          </Button>
        )}
      </div>

      {message && (
        <InlineNotification kind="success" role="status" lowContrast title={message} onCloseButtonClick={() => setMessage('')} />
      )}

      {error ? (
        <InlineNotification kind="error" lowContrast hideCloseButton title="The actions could not be loaded" subtitle={error} />
      ) : actions === null ? (
        <SkeletonText paragraph lineCount={3} />
      ) : actions.length === 0 ? (
        <p className="county-page__empty">No actions given yet.</p>
      ) : (
        <ul className="county-page__list">
          {actions.map((action) => (
            <li key={action.id} aria-label={action.title}>
              <div>
                <strong>{action.title}</strong>{' '}
                <Tag type={STATUS_TAG[action.status] ?? 'gray'} size="sm">{STATUS_LABEL[action.status] ?? action.status}</Tag>
                <p>
                  {[action.assignedTo && `For ${action.assignedTo}`, action.dueDate && `due ${formatDate(action.dueDate)}`]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                <p>{action.description}</p>
                {action.submissionNotes && (
                  <p>
                    <strong>Handed in:</strong> <span>{action.submissionNotes}</span>
                  </p>
                )}
                {action.reviewNotes && (
                  <p>
                    <strong>Your notes:</strong> <span>{action.reviewNotes}</span>
                  </p>
                )}
              </div>
              {action.status === 'SUBMITTED_FOR_REVIEW' && (
                <div className="county-page__buttons">
                  <Button size="sm" onClick={() => openReview(action, 'COMPLETED')}>Accept</Button>
                  <Button size="sm" kind="danger--tertiary" onClick={() => openReview(action, 'NEEDS_REVISION')}>Send back</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <Modal
          open
          size="sm"
          modalHeading="Give an action"
          primaryButtonText={saving ? 'Saving...' : 'Give action'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={saving}
          onRequestClose={() => setAdding(false)}
          onRequestSubmit={() => void handleAdd()}
        >
          <Stack gap={5}>
            {errorNotice}
            <Select
              id="action-assignee"
              labelText="Give to"
              value={form.assignedToId}
              onChange={(event) => setForm({ ...form, assignedToId: event.target.value })}
            >
              {assignees.map((person) => <SelectItem key={person.id} value={person.id} text={person.name} />)}
            </Select>
            <TextInput
              id="action-title"
              labelText="Title"
              maxLength={200}
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
            <TextArea
              id="action-description"
              labelText="What needs to be done"
              rows={3}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
            <TextArea
              id="action-outcome"
              labelText="Expected outcome (optional)"
              rows={2}
              value={form.expectedOutcome}
              onChange={(event) => setForm({ ...form, expectedOutcome: event.target.value })}
            />
            <TextInput
              id="action-due"
              type="date"
              labelText="Due date"
              min={today()}
              value={form.dueDate}
              onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
            />
          </Stack>
        </Modal>
      )}

      {reviewing && (
        <Modal
          open
          size="sm"
          danger={!accepting}
          modalHeading={`${accepting ? 'Accept' : 'Send back'} "${reviewing.action.title}"`}
          primaryButtonText={saving ? 'Saving...' : accepting ? 'Accept action' : 'Send back'}
          secondaryButtonText="Go back"
          primaryButtonDisabled={saving}
          onRequestClose={() => setReviewing(null)}
          onRequestSubmit={() => void handleReview()}
        >
          <Stack gap={5}>
            {errorNotice}
            <TextArea
              id="action-review-notes"
              labelText={accepting ? 'Notes (optional)' : 'What still needs to be done'}
              rows={3}
              value={reviewing.notes}
              onChange={(event) => setReviewing({ ...reviewing, notes: event.target.value })}
            />
          </Stack>
        </Modal>
      )}
    </section>
  )
}

export default ChallengeActions
