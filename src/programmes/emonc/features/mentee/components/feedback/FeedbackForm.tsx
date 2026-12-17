import { useState } from 'react'
import { Button, InlineNotification, Select, SelectItem, TextArea, TextInput } from '@carbon/react'

import {
  feedbackCategories,
  type FeedbackCategory,
  type MenteeFeedback,
  type MenteeModule,
  type NewFeedback,
} from '../../services/mentee.service.ts'

interface FeedbackFormProps {
  modules: MenteeModule[]
  // Feedback being changed; empty for new feedback.
  editing?: MenteeFeedback | null
  onSend: (feedback: NewFeedback) => Promise<void>
  onCancel?: () => void
}

const SUBJECT_LIMIT = 200

// Feedback is always about one module of one of the mentee's cohorts.
function FeedbackForm({ modules, editing, onSend, onCancel }: FeedbackFormProps) {
  const startModule = editing
    ? modules.find((item) => item.cohortId === editing.cohortId && item.id === editing.moduleId)
    : modules.length === 1
      ? modules[0]
      : undefined

  const [category, setCategory] = useState<FeedbackCategory>(editing?.category ?? 'TRAINING')
  const [assignmentId, setAssignmentId] = useState(startModule?.assignmentId ?? '')
  const [subject, setSubject] = useState(editing?.subject ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tried, setTried] = useState(false)

  const module = modules.find((item) => item.assignmentId === assignmentId)
  const problems = {
    module: module ? null : 'Choose the module this is about.',
    subject: subject.trim() ? null : 'Enter a subject.',
    description: description.trim() ? null : 'Write your feedback.',
  }
  const valid = !problems.module && !problems.subject && !problems.description
  const idPrefix = editing ? 'mentee-feedback-edit' : 'mentee-feedback'

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setTried(true)
    if (!valid || !module || sending) return
    setSending(true)
    setError(null)
    try {
      await onSend({
        category,
        subject: subject.trim(),
        description: description.trim(),
        cohortId: module.cohortId,
        trainingModuleId: module.id,
      })
      if (!editing) {
        setSubject('')
        setDescription('')
        setTried(false)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your feedback could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <form className="mws-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
      <Select
        id={`${idPrefix}-module`}
        labelText="Module"
        value={assignmentId}
        invalid={tried && Boolean(problems.module)}
        invalidText={problems.module ?? undefined}
        onChange={(event) => setAssignmentId(event.target.value)}
      >
        <SelectItem value="" text="Choose a module" />
        {modules.map((item) => (
          <SelectItem key={item.assignmentId} value={item.assignmentId} text={`${item.title} · ${item.cohortName}`} />
        ))}
      </Select>

      <Select
        id={`${idPrefix}-category`}
        labelText="About"
        value={category}
        onChange={(event) => setCategory(event.target.value as FeedbackCategory)}
      >
        {feedbackCategories.map((option) => (
          <SelectItem key={option.value} value={option.value} text={option.label} />
        ))}
      </Select>

      <TextInput
        id={`${idPrefix}-subject`}
        labelText="Subject"
        value={subject}
        maxLength={SUBJECT_LIMIT}
        invalid={tried && Boolean(problems.subject)}
        invalidText={problems.subject ?? undefined}
        onChange={(event) => setSubject(event.target.value)}
      />

      <TextArea
        id={`${idPrefix}-description`}
        labelText="Your feedback"
        rows={5}
        value={description}
        invalid={tried && Boolean(problems.description)}
        invalidText={problems.description ?? undefined}
        onChange={(event) => setDescription(event.target.value)}
      />

      {error && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title={editing ? 'Not saved.' : 'Not sent.'}
          subtitle={error}
        />
      )}

      <div className="mws-form__actions">
        {onCancel && (
          <Button kind="secondary" size="md" onClick={onCancel} disabled={sending}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="md" disabled={sending}>
          {sending ? (editing ? 'Saving...' : 'Sending...') : editing ? 'Save changes' : 'Send feedback'}
        </Button>
      </div>
    </form>
  )
}

export default FeedbackForm
