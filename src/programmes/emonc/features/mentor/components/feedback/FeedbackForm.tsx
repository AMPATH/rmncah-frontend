import { useState } from 'react'
import { InlineNotification, Modal, Select, SelectItem, Stack, TextArea, TextInput } from '@carbon/react'

import { formatLabel } from '../../../county-mentor/components/shared/labels'
import { sendFeedback, updateFeedback } from '../../services/mentor-feedback.service'
import type { SupportCohort } from '../../services/mentor-support.service'
import type { MentorFeedbackCategory, MentorFeedbackRecord } from '../../types/mentor-feedback.types'
import { errorText } from '../cohorts/cohortHelpers'
import CohortModuleFields from './CohortModuleFields'
import { FEEDBACK_CATEGORIES } from './supportHelpers'

interface FeedbackFormProps {
  // The feedback to change. Leave out to send new feedback.
  record?: MentorFeedbackRecord
  cohorts: SupportCohort[]
  assignmentId: string
  onSaved: (message: string) => void
  onClose: () => void
}

function FeedbackForm({ record, cohorts, assignmentId, onSaved, onClose }: FeedbackFormProps) {
  const [form, setForm] = useState({
    cohortId: record?.cohortId ?? (cohorts.length === 1 ? cohorts[0].id : ''),
    trainingModuleId: record?.trainingModuleId ?? '',
    category: record?.category ?? ('' as MentorFeedbackCategory | ''),
    subject: record?.subject ?? '',
    description: record?.description ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    const subject = form.subject.trim()
    const description = form.description.trim()
    // The backend only accepts feedback about a module of a cohort.
    if (!form.cohortId || !form.trainingModuleId || !form.category || !subject || !description) {
      setError('Fill in all the fields.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const input = { ...form, category: form.category, subject, description }
      await (record ? updateFeedback(record.id, input) : sendFeedback(input))
      onSaved(record ? 'Your changes are saved.' : 'Your feedback was sent to your County Mentor.')
    } catch (err) {
      setError(errorText(err))
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      size="sm"
      modalHeading={record ? 'Edit feedback' : 'Send feedback'}
      primaryButtonText={saving ? 'Saving...' : record ? 'Save changes' : 'Send feedback'}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={saving}
      onRequestClose={onClose}
      onRequestSubmit={() => void handleSave()}
    >
      <Stack gap={5}>
        <CohortModuleFields
          cohorts={cohorts}
          assignmentId={assignmentId}
          cohortId={form.cohortId}
          moduleId={form.trainingModuleId}
          onChange={(cohortId, trainingModuleId) => setForm({ ...form, cohortId, trainingModuleId })}
        />
        <Select
          id="feedback-category"
          labelText="What is it about?"
          value={form.category}
          onChange={(event) => setForm({ ...form, category: event.target.value as MentorFeedbackCategory })}
        >
          <SelectItem value="" text="Choose one" />
          {FEEDBACK_CATEGORIES.map((category) => <SelectItem key={category} value={category} text={formatLabel(category)} />)}
        </Select>
        <TextInput
          id="feedback-subject"
          labelText="Subject"
          maxLength={200}
          value={form.subject}
          onChange={(event) => setForm({ ...form, subject: event.target.value })}
        />
        <TextArea
          id="feedback-description"
          labelText="Your feedback"
          rows={4}
          value={form.description}
          onChange={(event) => setForm({ ...form, description: event.target.value })}
        />
        {/* At the end, beside the button that was pressed. */}
        {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={error} />}
      </Stack>
    </Modal>
  )
}

export default FeedbackForm
