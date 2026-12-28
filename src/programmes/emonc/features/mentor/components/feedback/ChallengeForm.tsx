import { useState } from 'react'
import { InlineNotification, Modal, Select, SelectItem, Stack, TextArea, TextInput } from '@carbon/react'

import { formatLabel } from '../../../county-mentor/components/shared/labels'
import { reportChallenge, updateChallenge } from '../../services/mentor-challenge.service'
import type { SupportCohort } from '../../services/mentor-support.service'
import type { MentorChallengeCategory, MentorChallengePriority, MentorChallengeRecord } from '../../types/mentor-challenge.types'
import { errorText } from '../cohorts/cohortHelpers'
import CohortModuleFields from './CohortModuleFields'
import { CHALLENGE_CATEGORIES, PRIORITIES } from './supportHelpers'

interface ChallengeFormProps {
  // The challenge to change. Leave out to report a new one.
  record?: MentorChallengeRecord
  facilities: { id: string; name: string }[]
  cohorts: SupportCohort[]
  assignmentId: string
  onSaved: (message: string) => void
  onClose: () => void
}

function ChallengeForm({ record, facilities, cohorts, assignmentId, onSaved, onClose }: ChallengeFormProps) {
  const [form, setForm] = useState({
    facilityId: record?.facilityId ?? (facilities.length === 1 ? facilities[0].id : ''),
    cohortId: record?.cohortId ?? '',
    trainingModuleId: record?.trainingModuleId ?? '',
    category: record?.category ?? ('' as MentorChallengeCategory | ''),
    priority: record?.priority ?? ('MEDIUM' as MentorChallengePriority),
    title: record?.title ?? '',
    description: record?.description ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    const title = form.title.trim()
    const description = form.description.trim()
    if (!form.facilityId || !form.category || !title || !description) {
      setError('Fill in the facility, the category, the title and what happened.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const input = {
        ...form,
        category: form.category,
        title,
        description,
        cohortId: form.cohortId || null,
        trainingModuleId: form.trainingModuleId || null,
      }
      await (record ? updateChallenge(record.id, input) : reportChallenge(input))
      onSaved(record ? 'Your changes are saved.' : 'The challenge was reported to your County Mentor.')
    } catch (err) {
      setError(errorText(err))
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      size="sm"
      modalHeading={record ? 'Edit challenge' : 'Report a challenge'}
      primaryButtonText={saving ? 'Saving...' : record ? 'Save changes' : 'Report challenge'}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={saving}
      onRequestClose={onClose}
      onRequestSubmit={() => void handleSave()}
    >
      <Stack gap={5}>
        <TextInput
          id="challenge-title"
          data-modal-primary-focus
          labelText="What is the problem?"
          placeholder="For example: The suction machine is broken"
          maxLength={200}
          value={form.title}
          onChange={(event) => setForm({ ...form, title: event.target.value })}
        />
        <TextArea
          id="challenge-description"
          labelText="What happened, and what help do you need?"
          rows={4}
          value={form.description}
          onChange={(event) => setForm({ ...form, description: event.target.value })}
        />
        <Select
          id="challenge-category"
          labelText="Category"
          value={form.category}
          onChange={(event) => setForm({ ...form, category: event.target.value as MentorChallengeCategory })}
        >
          <SelectItem value="" text="Choose one" />
          {CHALLENGE_CATEGORIES.map((category) => <SelectItem key={category} value={category} text={formatLabel(category)} />)}
        </Select>
        <Select
          id="challenge-priority"
          labelText="Priority"
          value={form.priority}
          onChange={(event) => setForm({ ...form, priority: event.target.value as MentorChallengePriority })}
        >
          {PRIORITIES.map((priority) => <SelectItem key={priority} value={priority} text={formatLabel(priority)} />)}
        </Select>
        <Select
          id="challenge-facility"
          labelText="Facility"
          // The backend checks the old cohort first, so a report cannot move to another facility.
          disabled={Boolean(record)}
          value={form.facilityId}
          onChange={(event) => setForm({ ...form, facilityId: event.target.value, cohortId: '', trainingModuleId: '' })}
        >
          <SelectItem value="" text="Choose a facility" />
          {facilities.map((facility) => <SelectItem key={facility.id} value={facility.id} text={facility.name} />)}
        </Select>
        <CohortModuleFields
          optional
          cohorts={cohorts.filter((cohort) => cohort.facility?.id === form.facilityId)}
          assignmentId={assignmentId}
          cohortId={form.cohortId}
          moduleId={form.trainingModuleId}
          onChange={(cohortId, trainingModuleId) => setForm({ ...form, cohortId, trainingModuleId })}
        />
        {/* At the end, beside the button that was pressed. */}
        {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={error} />}
      </Stack>
    </Modal>
  )
}

export default ChallengeForm
