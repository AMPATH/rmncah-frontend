import { useState } from 'react'
import { Button, InlineNotification, TextArea } from '@carbon/react'

import { Empty, Panel, Status } from '../ui/MenteeUi'
import { formatDate, type Tone } from '../ui/menteeFormat'
import type { SupportTask, TaskStatus } from '../../services/support.service.ts'

interface SupportTasksProps {
  tasks: SupportTask[]
  onSubmit: (task: SupportTask, notes: string) => Promise<void>
}

const NOTES_LIMIT = 5000

const taskTone: Record<TaskStatus, Tone> = {
  'To do': 'gray',
  'In progress': 'blue',
  'Sent for review': 'amber',
  'Needs changes': 'red',
  Done: 'green',
  Cancelled: 'gray',
}

// Tasks the county mentor gave the mentee to help resolve their requests.
function SupportTasks({ tasks, onSubmit }: SupportTasksProps) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [tried, setTried] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const open = tasks.find((task) => task.id === openId) ?? null
  const toDo = tasks.filter((task) => task.canSubmit).length

  function choose(task: SupportTask) {
    setOpenId(task.id === openId ? null : task.id)
    setNotes('')
    setTried(false)
    setError(null)
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setTried(true)
    if (!open || !notes.trim() || sending) return
    setSending(true)
    setError(null)
    try {
      await onSubmit(open, notes.trim())
      setOpenId(null)
      setNotes('')
      setTried(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This task could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Panel id="mentee-support-tasks" title="Tasks given to you" count={toDo > 0 ? `${toDo} to do` : tasks.length}>
      {tasks.length === 0 ? (
        <Empty title="No tasks">
          <p>When your county mentor asks you to do something about a challenge, it shows here.</p>
        </Empty>
      ) : (
        <div className="mws-table-wrap">
          <table className="mws-table">
            <thead>
              <tr>
                <th scope="col">Task</th>
                <th scope="col">For challenge</th>
                <th scope="col">Due</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id} className={task.id === openId ? 'mws-table__row--selected' : undefined}>
                  <td>
                    <button
                      type="button"
                      className="mws-link-button"
                      aria-pressed={task.id === openId}
                      onClick={() => choose(task)}
                    >
                      {task.title}
                    </button>
                    {task.givenBy && <span className="mws-row-title__meta">From {task.givenBy}</span>}
                  </td>
                  <td>{task.requestTitle}</td>
                  <td className="mws-table__nowrap">
                    {formatDate(task.dueDate, 'short')}
                    {task.overdue && <span className="mws-row-title__meta mws-text--danger">Overdue</span>}
                  </td>
                  <td>
                    <Status tone={taskTone[task.status]}>{task.status}</Status>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="mws-detail" aria-live="polite">
          <h3 className="mws-detail__title">{open.title}</h3>
          <p className="mws-detail__text">{open.description}</p>
          {open.expectedOutcome && (
            <p className="mws-detail__text">
              <strong>Expected result:</strong> {open.expectedOutcome}
            </p>
          )}
          {open.reviewNotes && <p className="mws-quote">Your mentor said: {open.reviewNotes}</p>}
          {open.completionNotes && !open.canSubmit && <p className="mws-quote">You said: {open.completionNotes}</p>}

          {open.canSubmit ? (
            <form className="mws-task-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
              <TextArea
                id="mentee-task-notes"
                labelText="What did you do?"
                rows={3}
                value={notes}
                maxLength={NOTES_LIMIT}
                invalid={tried && !notes.trim()}
                invalidText="Say what you did before sending."
                onChange={(event) => setNotes(event.target.value)}
              />
              {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not sent." subtitle={error} />}
              <div className="mws-form__actions">
                <Button kind="secondary" size="md" disabled={sending} onClick={() => setOpenId(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="md" disabled={sending}>
                  {sending ? 'Sending...' : 'Send for review'}
                </Button>
              </div>
            </form>
          ) : (
            <p className="mws-row-title__meta">
              {open.status === 'Sent for review'
                ? 'Your mentor is checking this task.'
                : open.status === 'Done'
                  ? 'Your mentor marked this task done.'
                  : 'This task was cancelled.'}
            </p>
          )}
        </div>
      )}
    </Panel>
  )
}

export default SupportTasks
