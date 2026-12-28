import { useCallback, useEffect, useState } from 'react'
import { Button, InlineNotification, OverflowMenu, OverflowMenuItem, Select, SelectItem, SkeletonText } from '@carbon/react'

import {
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
import type { CohortModule, PublishedModule, SessionStatus, TrainingSession } from '../../services/mentor-cohort-manage.service.ts'
import { StatusTag } from '../../../county-mentor/components/shared/PageParts'
import { formatLabel } from '../../../county-mentor/components/shared/labels'
import ConfirmDialog from './ConfirmDialog'
import SessionForm from './SessionForm'
import { errorText } from './cohortHelpers'
import { SESSION_ACTIONS, SESSION_TYPES, sessionWhen } from './sessionLabels'

interface CohortModulesProps {
  cohortId: string
  assignmentId: string
  // False once the cohort is completed or cancelled.
  canChange: boolean
  onChanged: () => void
}

interface Loaded {
  modules: CohortModule[]
  published: PublishedModule[]
  // Null when the sessions of a module could not be loaded.
  sessions: Record<string, TrainingSession[] | null>
}

type Dialog =
  | { kind: 'session'; module: CohortModule; session?: TrainingSession }
  | { kind: 'removeModule'; module: CohortModule }
  | { kind: 'deleteSession'; session: TrainingSession }
  | { kind: 'finalStatus'; session: TrainingSession; status: SessionStatus; label: string }

// The modules given to a cohort, and the training sessions planned for each.
function CohortModules({ cohortId, assignmentId, canChange, onChanged }: CohortModulesProps) {
  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<Dialog | null>(null)

  const fetchAll = useCallback(async (): Promise<Loaded> => {
    const [modules, published] = await Promise.all([
      getCohortModules(cohortId, assignmentId),
      canChange ? getPublishedModules(assignmentId) : [],
    ])
    const lists = await Promise.all(modules.map((item) => getModuleSessions(item.assignmentId, assignmentId).catch(() => null)))
    return { modules, published, sessions: Object.fromEntries(modules.map((item, index) => [item.assignmentId, lists[index]])) }
  }, [cohortId, assignmentId, canChange])

  useEffect(() => {
    let cancelled = false
    fetchAll()
      .then((loaded) => {
        if (!cancelled) setData(loaded)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err))
      })
    return () => {
      cancelled = true
    }
  }, [fetchAll])

  // Shows what was done, then loads the list again.
  async function finish(done: string) {
    setDialog(null)
    setMessage(done)
    setError('')
    try {
      setData(await fetchAll())
    } catch (err) {
      setError(errorText(err))
    }
  }

  // For changes that are made without asking first.
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await action()
      await finish(done)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  function handleStatus(session: TrainingSession, { to, label, final }: (typeof SESSION_ACTIONS)[number]) {
    if (final) setDialog({ kind: 'finalStatus', session, status: to, label })
    else void run(() => changeSessionStatus(session.id, to, assignmentId), `"${session.title}" is now ${formatLabel(to).toLowerCase()}.`)
  }

  const errorNotice = error && (
    <InlineNotification kind="error" lowContrast hideCloseButton title="Something went wrong" subtitle={error} />
  )
  if (!data) return errorNotice || <SkeletonText paragraph lineCount={5} />

  const given = new Set(data.modules.map((item) => item.moduleId))
  const notGiven = data.published.filter((item) => !given.has(item.id))
  const chosenModule = notGiven.find((item) => item.id === chosen)

  return (
    <div>
      {errorNotice}
      {message && <InlineNotification kind="success" role="status" lowContrast title={message} onCloseButtonClick={() => setMessage('')} />}

      {canChange && (
        <div className="county-page__add">
          <Select
            id="module-to-give"
            labelText="Give a module"
            value={chosenModule?.id ?? ''}
            disabled={busy || notGiven.length === 0}
            onChange={(event) => setChosen(event.target.value)}
          >
            <SelectItem value="" text={notGiven.length === 0 ? 'No other published modules' : 'Choose a published module'} />
            {notGiven.map((item) => <SelectItem key={item.id} value={item.id} text={item.title} />)}
          </Select>
          <Button
            size="md"
            disabled={busy || !chosenModule}
            onClick={() => {
              if (!chosenModule) return
              void run(() => giveModuleToCohort(cohortId, chosenModule.id, assignmentId), `"${chosenModule.title}" was given to this cohort.`).then(onChanged)
            }}
          >
            Give module
          </Button>
        </div>
      )}

      {data.modules.length === 0 && <p className="county-page__empty">No modules given to this cohort yet.</p>}

      {data.modules.map((module) => {
        const sessions = data.sessions[module.assignmentId]
        return (
          <section key={module.assignmentId} className="county-page__section" aria-label={module.title}>
            <div className="county-page__section-header">
              <div>
                <h2>{module.title}</h2>
                {sessions && (
                  <p className="county-page__muted">
                    {sessions.length === 1 ? '1 training session' : `${sessions.length} training sessions`}
                  </p>
                )}
              </div>
              {canChange && (
                <div className="county-page__header-actions">
                  <Button size="sm" kind="danger--ghost" disabled={busy} onClick={() => setDialog({ kind: 'removeModule', module })}>
                    Remove module
                  </Button>
                  <Button size="sm" kind="tertiary" disabled={busy} onClick={() => setDialog({ kind: 'session', module })}>
                    Schedule session
                  </Button>
                </div>
              )}
            </div>

            {!sessions ? (
              <p className="county-page__empty">The sessions of this module could not be loaded.</p>
            ) : sessions.length === 0 ? (
              <p className="county-page__empty">No sessions scheduled.</p>
            ) : (
              <ul className="county-page__list">
                {sessions.map((session) => (
                  <li key={session.id} className="county-page__menu-row" aria-label={session.title}>
                    <div>
                      <strong>{session.title}</strong> <StatusTag status={session.status} />
                      <p>{[sessionWhen(session), SESSION_TYPES[session.trainingType], session.venue].filter(Boolean).join(' · ')}</p>
                      {session.description && <p>{session.description}</p>}
                      {session.notes && <p>Notes: {session.notes}</p>}
                    </div>
                    {canChange && session.status !== 'COMPLETED' && (
                      <OverflowMenu flipped size="md" aria-label={`Actions for ${session.title}`} iconDescription={`Actions for ${session.title}`}>
                        {(session.status === 'CANCELLED' ? [] : SESSION_ACTIONS)
                          .filter((action) => action.to !== session.status)
                          .map((action) => (
                            <OverflowMenuItem key={action.to} itemText={action.label} onClick={() => handleStatus(session, action)} />
                          ))}
                        {session.status === 'CANCELLED' ? null : (
                          <OverflowMenuItem itemText="Edit" onClick={() => setDialog({ kind: 'session', module, session })} />
                        )}
                        <OverflowMenuItem isDelete hasDivider itemText="Delete" onClick={() => setDialog({ kind: 'deleteSession', session })} />
                      </OverflowMenu>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}

      {dialog?.kind === 'session' && (
        <SessionForm
          moduleTitle={dialog.module.title}
          session={dialog.session}
          onClose={() => setDialog(null)}
          onSave={async (values) => {
            if (dialog.session) await updateSession(dialog.session.id, values, assignmentId)
            else await scheduleSession(dialog.module.assignmentId, values, assignmentId)
            await finish(dialog.session ? 'Session updated.' : 'Session scheduled.')
          }}
        />
      )}
      {dialog?.kind === 'removeModule' && (
        <ConfirmDialog
          danger
          title={`Remove "${dialog.module.title}"?`}
          action="Remove module"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await removeModuleFromCohort(cohortId, dialog.module.assignmentId, assignmentId)
            await finish(`"${dialog.module.title}" was removed from this cohort.`)
            onChanged()
          }}
        >
          <p>Its training sessions and the mentees&apos; progress on it are deleted too. This cannot be undone.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'deleteSession' && (
        <ConfirmDialog
          danger
          title={`Delete "${dialog.session.title}"?`}
          action="Delete session"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteSession(dialog.session.id, assignmentId)
            await finish('Session deleted.')
          }}
        >
          <p>The session is taken off the schedule.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'finalStatus' && (
        <ConfirmDialog
          danger={dialog.status === 'CANCELLED'}
          title={`${dialog.label}?`}
          action={dialog.label}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await changeSessionStatus(dialog.session.id, dialog.status, assignmentId)
            await finish(`"${dialog.session.title}" is now ${formatLabel(dialog.status).toLowerCase()}.`)
          }}
        >
          <p>&quot;{dialog.session.title}&quot; cannot be changed after this.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

export default CohortModules
