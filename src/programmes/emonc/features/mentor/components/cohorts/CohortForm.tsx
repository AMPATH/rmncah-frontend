import { useState } from 'react'
import { InlineNotification, Modal, Stack, TextArea, TextInput } from '@carbon/react'

import type { CohortChanges, MyCohort } from '../../services/mentor-cohort.service'
import { errorText, today } from './cohortHelpers'

interface CohortFormProps {
  // The cohort to change. Leave out to create one.
  cohort?: MyCohort
  facility: string | null
  // Close the form here once it has worked. An error is shown in the form.
  onSave: (values: CohortChanges) => Promise<unknown>
  onClose: () => void
}

function CohortForm({ cohort, facility, onSave, onClose }: CohortFormProps) {
  const [name, setName] = useState(cohort?.name ?? '')
  const [description, setDescription] = useState(cohort?.description ?? '')
  const [startDate, setStartDate] = useState(cohort?.startDate?.slice(0, 10) ?? '')
  const [endDate, setEndDate] = useState(cohort?.endDate?.slice(0, 10) ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // The backend accepts past dates, so a new cohort is checked here.
  function findProblem(): string {
    if (!name.trim() || !startDate || !endDate) return 'Fill in the name, the start date and the end date.'
    if (!cohort && startDate < today()) return 'The start date cannot be in the past.'
    if (endDate < startDate) return 'The end date cannot be before the start date.'
    return ''
  }

  async function handleSave() {
    const problem = findProblem()
    setError(problem)
    if (problem) return
    setSaving(true)
    try {
      await onSave({ name: name.trim(), description: description.trim(), startDate, endDate })
    } catch (err) {
      setError(errorText(err))
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      size="sm"
      modalHeading={cohort ? 'Edit cohort' : 'Create a cohort'}
      primaryButtonText={saving ? 'Saving...' : cohort ? 'Save changes' : 'Create cohort'}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={saving}
      onRequestClose={onClose}
      onRequestSubmit={() => void handleSave()}
    >
      <Stack gap={5}>
        {!cohort && (
          <p>
            The cohort is for {facility ?? 'your facility'}. It starts as a draft, so you can add mentees and modules before you activate it.
          </p>
        )}
        {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={error} />}
        <TextInput
          id="cohort-name"
          data-modal-primary-focus
          labelText="Cohort name"
          maxLength={150}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <TextArea
          id="cohort-description"
          labelText="Description (optional)"
          rows={3}
          maxLength={2000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <TextInput
          id="cohort-start"
          type="date"
          labelText="Start date"
          min={cohort ? undefined : today()}
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
        <TextInput
          id="cohort-end"
          type="date"
          labelText="Expected end date"
          min={startDate || undefined}
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
        />
      </Stack>
    </Modal>
  )
}

export default CohortForm
