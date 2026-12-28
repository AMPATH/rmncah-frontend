import { useState } from 'react'
import { InlineNotification, Modal, Select, SelectItem, Stack, TextArea, TextInput } from '@carbon/react'

import type { SessionInput, TrainingSession, TrainingType } from '../../services/mentor-cohort-manage.service.ts'
import { errorText } from './cohortHelpers'
import { SESSION_TYPES } from './sessionLabels'

interface SessionFormProps {
  moduleTitle: string
  // The session to change. Leave out to schedule one.
  session?: TrainingSession
  // Close the form here once it has worked. An error is shown in the form.
  onSave: (values: SessionInput) => Promise<unknown>
  onClose: () => void
}

function SessionForm({ moduleTitle, session, onSave, onClose }: SessionFormProps) {
  const [values, setValues] = useState({
    title: session?.title ?? '',
    trainingType: session?.trainingType ?? ('THEORY' as TrainingType),
    startDate: session?.startDate ?? '',
    startTime: session?.startTime ?? '09:00',
    endDate: session?.endDate ?? '',
    endTime: session?.endTime ?? '11:00',
    venue: session?.venue ?? '',
    description: session?.description ?? '',
    notes: session?.notes ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const field = (key: Exclude<keyof typeof values, 'trainingType'>) => ({
    id: `session-${key}`,
    value: values[key],
    onChange: (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value }),
  })

  async function handleSave() {
    const input = { ...values, endDate: values.endDate || values.startDate }
    if (!input.title.trim() || !input.startDate || !input.startTime || !input.endTime) {
      setError('Fill in the title, the start date and the times.')
      return
    }
    if (`${input.endDate} ${input.endTime}` <= `${input.startDate} ${input.startTime}`) {
      setError('The session must end after it starts.')
      return
    }
    setError('')
    setSaving(true)
    try {
      await onSave(input)
    } catch (err) {
      setError(errorText(err))
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      size="sm"
      modalLabel={moduleTitle}
      modalHeading={session ? 'Edit session' : 'Schedule a session'}
      primaryButtonText={saving ? 'Saving...' : session ? 'Save changes' : 'Schedule session'}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={saving}
      onRequestClose={onClose}
      onRequestSubmit={() => void handleSave()}
    >
      <Stack gap={5}>
        {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={error} />}
        <TextInput {...field('title')} data-modal-primary-focus labelText="Title" maxLength={200} />
        <Select
          id="session-type"
          labelText="Type"
          value={values.trainingType}
          onChange={(event) => setValues({ ...values, trainingType: event.target.value as TrainingType })}
        >
          {Object.entries(SESSION_TYPES).map(([type, label]) => <SelectItem key={type} value={type} text={label} />)}
        </Select>
        <TextInput {...field('startDate')} type="date" labelText="Start date" />
        <TextInput {...field('startTime')} type="time" labelText="Start time" />
        <TextInput
          {...field('endDate')}
          type="date"
          labelText="End date"
          helperText="Leave empty if it ends the same day."
          min={values.startDate || undefined}
        />
        <TextInput {...field('endTime')} type="time" labelText="End time" />
        <TextInput {...field('venue')} labelText="Venue (optional)" maxLength={255} />
        <TextArea {...field('description')} labelText="Description (optional)" rows={2} />
        <TextArea {...field('notes')} labelText="Notes (optional)" rows={2} />
      </Stack>
    </Modal>
  )
}

export default SessionForm
