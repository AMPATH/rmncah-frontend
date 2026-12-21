import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import {
  changeCohortStatus,
  changeSessionStatus,
  deleteSession,
  getCohortModules,
  getModuleSessions,
  getPublishedModules,
  giveModuleToCohort,
  removeModuleFromCohort,
  scheduleSession,
  updateSession,
} from '../../services/mentor-cohort-manage.service.ts'
import type {
  CohortModule,
  CohortStatusChange,
  PublishedModule,
  SessionInput,
  SessionStatus,
  TrainingSession,
  TrainingType,
} from '../../services/mentor-cohort-manage.service.ts'

import '../../../../styles/workflow.scss'

interface CohortManageProps {
  cohortId: string
  cohortStatus: string
  assignmentId: string | null
  onChanged: () => void
}

interface Confirm {
  title: string
  body: string
  action: string
  run: () => Promise<unknown>
  done: string
  refreshCohort?: boolean
}

const TYPE_LABEL: Record<TrainingType, string> = {
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  COMBINED: 'Theory and practical',
}

const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  PLANNED: 'Planned',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  POSTPONED: 'Postponed',
}

const EMPTY_SESSION: SessionInput = {
  title: '',
  trainingType: 'THEORY',
  description: '',
  startDate: '',
  startTime: '09:00',
  endDate: '',
  endTime: '11:00',
  venue: '',
  notes: '',
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong'
}

// What the mentor may change the cohort to from its current status.
function statusActions(status: string): { to: CohortStatusChange; label: string; body: string }[] {
  if (status === 'DRAFT') {
    return [
      { to: 'ACTIVE', label: 'Activate cohort', body: 'Mentees will see the cohort and its modules.' },
      { to: 'CANCELLED', label: 'Cancel cohort', body: 'The cohort will stop and cannot be reopened.' },
    ]
  }
  if (status === 'ACTIVE') {
    return [
      { to: 'COMPLETED', label: 'Mark as completed', body: 'The cohort will be closed as finished.' },
      { to: 'CANCELLED', label: 'Cancel cohort', body: 'The cohort will stop and cannot be reopened.' },
    ]
  }
  return []
}

function canEditSession(session: TrainingSession): boolean {
  return session.status !== 'COMPLETED' && session.status !== 'CANCELLED'
}

function formatDate(value: string): string {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

function sessionWhen(session: TrainingSession): string {
  const start = `${formatDate(session.startDate)}, ${session.startTime}`
  return session.endDate === session.startDate
    ? `${start}–${session.endTime}`
    : `${start} to ${formatDate(session.endDate)}, ${session.endTime}`
}

function CohortManage({ cohortId, cohortStatus, assignmentId, onChanged }: CohortManageProps) {
  const status = cohortStatus.toUpperCase()
  const open = status === 'DRAFT' || status === 'ACTIVE'

  const [modules, setModules] = useState<CohortModule[]>([])
  const [published, setPublished] = useState<PublishedModule[]>([])
  const [sessions, setSessions] = useState<Record<string, TrainingSession[]>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [moduleToGive, setModuleToGive] = useState('')
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [form, setForm] = useState<{ moduleAssignmentId: string; sessionId: string | null; values: SessionInput } | null>(null)
  const [formError, setFormError] = useState('')

  const fetchAll = useCallback(async () => {
    const [given, available] = await Promise.all([
      getCohortModules(cohortId, assignmentId),
      open ? getPublishedModules(assignmentId) : Promise.resolve([]),
    ])
    const sessionLists = await Promise.all(
      given.map((item) => getModuleSessions(item.assignmentId, assignmentId).catch(() => [])),
    )
    const byModule: Record<string, TrainingSession[]> = {}
    given.forEach((item, index) => {
      byModule[item.assignmentId] = sessionLists[index]
    })
    return { given, available, byModule }
  }, [cohortId, assignmentId, open])

  async function load() {
    const data = await fetchAll()
    setModules(data.given)
    setPublished(data.available)
    setSessions(data.byModule)
  }

  useEffect(() => {
    let cancelled = false
    fetchAll()
      .then((data) => {
        if (cancelled) return
        setModules(data.given)
        setPublished(data.available)
        setSessions(data.byModule)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [fetchAll])

  async function run(action: () => Promise<unknown>, done: string, refreshCohort = false) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
      setMessage(done)
      if (refreshCohort) onChanged()
      else await load()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
      setConfirm(null)
    }
  }

  const givenIds = new Set(modules.map((item) => item.moduleId))
  const notGiven = published.filter((item) => !givenIds.has(item.id))

  function handleGive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const chosen = published.find((item) => item.id === moduleToGive)
    if (!chosen) return
    void run(() => giveModuleToCohort(cohortId, chosen.id, assignmentId), `"${chosen.title}" was given to this cohort.`).then(() =>
      setModuleToGive(''),
    )
  }

  function openNewSession(moduleAssignmentId: string) {
    setFormError('')
    setForm({ moduleAssignmentId, sessionId: null, values: { ...EMPTY_SESSION } })
  }

  function openEditSession(moduleAssignmentId: string, session: TrainingSession) {
    setFormError('')
    setForm({
      moduleAssignmentId,
      sessionId: session.id,
      values: {
        title: session.title,
        trainingType: session.trainingType,
        description: session.description,
        startDate: session.startDate,
        startTime: session.startTime,
        endDate: session.endDate,
        endTime: session.endTime,
        venue: session.venue,
        notes: session.notes,
      },
    })
  }

  function setValue<K extends keyof SessionInput>(key: K, value: SessionInput[K]) {
    setForm((current) => (current ? { ...current, values: { ...current.values, [key]: value } } : current))
  }

  async function handleSaveSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form) return
    const values = { ...form.values, endDate: form.values.endDate || form.values.startDate }
    if (`${values.endDate} ${values.endTime}` <= `${values.startDate} ${values.startTime}`) {
      setFormError('The session must end after it starts.')
      return
    }
    setFormError('')
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (form.sessionId) await updateSession(form.sessionId, values, assignmentId)
      else await scheduleSession(form.moduleAssignmentId, values, assignmentId)
      setMessage(form.sessionId ? 'Session updated.' : 'Session scheduled.')
      setForm(null)
      await load()
    } catch (err) {
      setFormError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p className="wf-state">Loading modules and sessions...</p>

  const actions = statusActions(status)

  return (
    <div className="wf">
      {error && (
        <p className="wf-notice wf-notice--error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="wf-notice wf-notice--success" role="status">
          {message}
        </p>
      )}

      <section className="wf-block" aria-labelledby="cohort-status-heading">
        <div className="wf-heading">
          <div>
            <h4 id="cohort-status-heading">Cohort status</h4>
            <p>
              {status === 'DRAFT' && 'This cohort is a draft. Mentees cannot see it until you activate it.'}
              {status === 'ACTIVE' && 'This cohort is running. Mentees can see it and its modules.'}
              {status === 'COMPLETED' && 'This cohort is completed.'}
              {status === 'CANCELLED' && 'This cohort was cancelled.'}
              {status === 'PAUSED' && 'This cohort is paused.'}
            </p>
          </div>
          <span className={`wf-badge wf-badge--${status.toLowerCase()}`}>{status.charAt(0) + status.slice(1).toLowerCase()}</span>
        </div>
        {actions.length > 0 && (
          <div className="wf-actions">
            {actions.map((item) => (
              <button
                key={item.to}
                type="button"
                className={item.to === 'CANCELLED' ? 'wf-button wf-button--danger' : 'wf-button wf-button--primary'}
                disabled={busy}
                onClick={() =>
                  setConfirm({
                    title: `${item.label}?`,
                    body: item.body,
                    action: item.label,
                    run: () => changeCohortStatus(cohortId, item.to, assignmentId),
                    done: 'Cohort status updated.',
                    refreshCohort: true,
                  })
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="wf-block" aria-labelledby="cohort-modules-heading">
        <div className="wf-heading">
          <div>
            <h4 id="cohort-modules-heading">Modules</h4>
            <p>Published modules given to this cohort, and the training sessions planned for each.</p>
          </div>
          <span className="wf-count">{modules.length}</span>
        </div>

        {open && (
          <form className="wf-give" onSubmit={handleGive}>
            <label>
              Give a module
              <select value={moduleToGive} onChange={(event) => setModuleToGive(event.target.value)} disabled={busy || notGiven.length === 0}>
                <option value="">{notGiven.length === 0 ? 'No other published modules' : 'Choose a published module'}</option>
                {notGiven.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="wf-button wf-button--primary" disabled={busy || !moduleToGive}>
              Give module
            </button>
          </form>
        )}

        {modules.length === 0 ? (
          <p className="wf-empty">No modules given to this cohort yet.</p>
        ) : (
          <ul className="wf-modules">
            {modules.map((item) => {
              const list = sessions[item.assignmentId] ?? []
              return (
                <li key={item.assignmentId} className="wf-module" aria-label={item.title}>
                  <div className="wf-module-head">
                    <strong>{item.title}</strong>
                    <div className="wf-actions">
                      {open && (
                        <button type="button" className="wf-button" disabled={busy} onClick={() => openNewSession(item.assignmentId)}>
                          Schedule session
                        </button>
                      )}
                      {open && (
                        <button
                          type="button"
                          className="wf-button wf-button--danger"
                          disabled={busy}
                          onClick={() =>
                            setConfirm({
                              title: `Remove "${item.title}"?`,
                              body: "The module will be taken off this cohort. Its sessions and the mentees' progress on it will be removed too.",
                              action: 'Remove module',
                              run: () => removeModuleFromCohort(cohortId, item.assignmentId, assignmentId),
                              done: `"${item.title}" was removed from this cohort.`,
                            })
                          }
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {list.length === 0 ? (
                    <p className="wf-empty">No sessions scheduled.</p>
                  ) : (
                    <table className="wf-sessions">
                      <thead>
                        <tr>
                          <th scope="col">Session</th>
                          <th scope="col">When</th>
                          <th scope="col">Type</th>
                          <th scope="col">Status</th>
                          <th scope="col">
                            <span className="wf-sr">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((session) => (
                          <tr key={session.id}>
                            <td>
                              <strong>{session.title}</strong>
                              {session.venue && <span className="wf-meta">{session.venue}</span>}
                            </td>
                            <td>{sessionWhen(session)}</td>
                            <td>{TYPE_LABEL[session.trainingType]}</td>
                            <td>
                              {canEditSession(session) && open ? (
                                <select
                                  aria-label={`Status of ${session.title}`}
                                  value={session.status}
                                  disabled={busy}
                                  onChange={(event) => {
                                    const next = event.target.value as SessionStatus
                                    void run(() => changeSessionStatus(session.id, next, assignmentId), `"${session.title}" is now ${SESSION_STATUS_LABEL[next].toLowerCase()}.`)
                                  }}
                                >
                                  {(Object.keys(SESSION_STATUS_LABEL) as SessionStatus[]).map((key) => (
                                    <option key={key} value={key}>
                                      {SESSION_STATUS_LABEL[key]}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                SESSION_STATUS_LABEL[session.status]
                              )}
                            </td>
                            <td className="wf-row-actions">
                              {canEditSession(session) && open && (
                                <button type="button" className="wf-link" disabled={busy} onClick={() => openEditSession(item.assignmentId, session)}>
                                  Edit
                                </button>
                              )}
                              {session.status !== 'COMPLETED' && open && (
                                <button
                                  type="button"
                                  className="wf-link wf-link--danger"
                                  disabled={busy}
                                  onClick={() =>
                                    setConfirm({
                                      title: `Delete "${session.title}"?`,
                                      body: 'The session will be removed from the schedule.',
                                      action: 'Delete session',
                                      run: () => deleteSession(session.id, assignmentId),
                                      done: 'Session deleted.',
                                    })
                                  }
                                >
                                  Delete
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {form && (
        <div className="wf-overlay" role="presentation">
          <form className="wf-dialog" role="dialog" aria-modal="true" aria-labelledby="session-form-heading" onSubmit={handleSaveSession}>
            <h3 id="session-form-heading">{form.sessionId ? 'Edit session' : 'Schedule a session'}</h3>
            {formError && (
              <p className="wf-notice wf-notice--error" role="alert">
                {formError}
              </p>
            )}
            <div className="wf-grid">
              <label className="wf-full">
                Title
                <input value={form.values.title} maxLength={200} required onChange={(event) => setValue('title', event.target.value)} />
              </label>
              <label>
                Type
                <select value={form.values.trainingType} onChange={(event) => setValue('trainingType', event.target.value as TrainingType)}>
                  {(Object.keys(TYPE_LABEL) as TrainingType[]).map((key) => (
                    <option key={key} value={key}>
                      {TYPE_LABEL[key]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Venue
                <input value={form.values.venue ?? ''} maxLength={255} onChange={(event) => setValue('venue', event.target.value)} />
              </label>
              <label>
                Start date
                <input type="date" value={form.values.startDate} required onChange={(event) => setValue('startDate', event.target.value)} />
              </label>
              <label>
                Start time
                <input type="time" value={form.values.startTime} required onChange={(event) => setValue('startTime', event.target.value)} />
              </label>
              <label>
                End date
                <input
                  type="date"
                  value={form.values.endDate}
                  min={form.values.startDate || undefined}
                  placeholder="Same day"
                  onChange={(event) => setValue('endDate', event.target.value)}
                />
              </label>
              <label>
                End time
                <input type="time" value={form.values.endTime} required onChange={(event) => setValue('endTime', event.target.value)} />
              </label>
              <label className="wf-full">
                Description
                <textarea rows={2} value={form.values.description ?? ''} onChange={(event) => setValue('description', event.target.value)} />
              </label>
              <label className="wf-full">
                Notes
                <textarea rows={2} value={form.values.notes ?? ''} onChange={(event) => setValue('notes', event.target.value)} />
              </label>
            </div>
            <p className="wf-hint">Leave the end date empty for a session that ends the same day.</p>
            <div className="wf-dialog-actions">
              <button type="button" className="wf-button" disabled={busy} onClick={() => setForm(null)}>
                Cancel
              </button>
              <button type="submit" className="wf-button wf-button--primary" disabled={busy}>
                {busy ? 'Saving...' : form.sessionId ? 'Save changes' : 'Schedule session'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirm && (
        <div className="wf-overlay" role="presentation">
          <div className="wf-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cohort-confirm-heading">
            <h3 id="cohort-confirm-heading">{confirm.title}</h3>
            <p>{confirm.body}</p>
            <div className="wf-dialog-actions">
              <button type="button" className="wf-button" disabled={busy} onClick={() => setConfirm(null)}>
                Go back
              </button>
              <button
                type="button"
                className="wf-button wf-button--primary"
                disabled={busy}
                onClick={() => void run(confirm.run, confirm.done, confirm.refreshCohort)}
              >
                {busy ? 'Saving...' : confirm.action}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CohortManage
