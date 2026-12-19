import { useState } from 'react'
import { Button, InlineNotification, Select, SelectItem, TextArea, TextInput } from '@carbon/react'

import type { MenteeFacility } from '../../hooks/useMenteeFacilities'
import type { MenteeCohort, MenteeModule } from '../../services/mentee.service.ts'
import {
  supportCategories,
  supportPriorities,
  type NewSupportRequest,
  type SupportCategory,
  type SupportPriority,
  type SupportRequest,
} from '../../services/support.service.ts'

interface SupportFormProps {
  facilities: MenteeFacility[]
  cohorts: MenteeCohort[]
  modules: MenteeModule[]
  // The request being changed; empty for a new one.
  editing?: SupportRequest | null
  onSend: (request: NewSupportRequest) => Promise<void>
  onCancel?: () => void
}

const TITLE_LIMIT = 200

function SupportForm({ facilities, cohorts, modules, editing, onSend, onCancel }: SupportFormProps) {
  const activeCohort = cohorts.find((cohort) => cohort.status === 'Active')

  const [facilityId, setFacilityId] = useState(editing?.facilityId ?? (facilities.length === 1 ? facilities[0].id : ''))
  const [cohortId, setCohortId] = useState(editing ? editing.cohortId : (activeCohort?.id ?? ''))
  const [moduleId, setModuleId] = useState(editing?.moduleId ?? '')
  const [category, setCategory] = useState<SupportCategory>(editing?.category ?? 'TRAINING')
  const [priority, setPriority] = useState<SupportPriority>(editing?.priority ?? 'MEDIUM')
  const [title, setTitle] = useState(editing?.title ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tried, setTried] = useState(false)

  // Modules given to the chosen cohort, or to any of the mentee's cohorts.
  const moduleOptions = new Map<string, string>()
  for (const module of modules) {
    if (!cohortId || module.cohortId === cohortId) moduleOptions.set(module.id, module.title)
  }

  const problems = {
    facility: facilityId ? null : 'Choose the facility this is about.',
    title: title.trim() ? null : 'Say what the challenge is.',
    description: description.trim() ? null : 'Describe the challenge.',
  }
  const valid = !problems.facility && !problems.title && !problems.description
  const idPrefix = editing ? 'mentee-support-edit' : 'mentee-support'

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setTried(true)
    if (!valid || sending) return
    setSending(true)
    setError(null)
    try {
      await onSend({
        facilityId,
        ...(cohortId ? { cohortId } : {}),
        ...(moduleId && moduleOptions.has(moduleId) ? { trainingModuleId: moduleId } : {}),
        category,
        priority,
        title: title.trim(),
        description: description.trim(),
      })
      if (!editing) {
        setTitle('')
        setDescription('')
        setModuleId('')
        setTried(false)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your challenge could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <form className="mws-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
      <Select
        id={`${idPrefix}-facility`}
        labelText="Facility"
        value={facilityId}
        invalid={tried && Boolean(problems.facility)}
        invalidText={problems.facility ?? undefined}
        onChange={(event) => setFacilityId(event.target.value)}
      >
        {facilities.length !== 1 && <SelectItem value="" text="Choose a facility" />}
        {facilities.map((facility) => (
          <SelectItem key={facility.id} value={facility.id} text={facility.name} />
        ))}
      </Select>

      <Select id={`${idPrefix}-cohort`} labelText="Cohort (optional)" value={cohortId} onChange={(event) => setCohortId(event.target.value)}>
        <SelectItem value="" text="Not about a cohort" />
        {cohorts.map((cohort) => (
          <SelectItem key={cohort.id} value={cohort.id} text={cohort.name} />
        ))}
      </Select>

      <Select id={`${idPrefix}-module`} labelText="Module (optional)" value={moduleId} onChange={(event) => setModuleId(event.target.value)}>
        <SelectItem value="" text="Not about a module" />
        {[...moduleOptions.entries()].map(([id, moduleTitle]) => (
          <SelectItem key={id} value={id} text={moduleTitle} />
        ))}
      </Select>

      <div className="mws-form__pair">
        <Select
          id={`${idPrefix}-category`}
          labelText="About"
          value={category}
          onChange={(event) => setCategory(event.target.value as SupportCategory)}
        >
          {supportCategories.map((option) => (
            <SelectItem key={option.value} value={option.value} text={option.label} />
          ))}
        </Select>
        <Select
          id={`${idPrefix}-priority`}
          labelText="How urgent"
          value={priority}
          onChange={(event) => setPriority(event.target.value as SupportPriority)}
        >
          {supportPriorities.map((option) => (
            <SelectItem key={option.value} value={option.value} text={option.label} />
          ))}
        </Select>
      </div>

      <TextInput
        id={`${idPrefix}-title`}
        labelText="What is the challenge?"
        placeholder="A short title"
        value={title}
        maxLength={TITLE_LIMIT}
        invalid={tried && Boolean(problems.title)}
        invalidText={problems.title ?? undefined}
        onChange={(event) => setTitle(event.target.value)}
      />

      <TextArea
        id={`${idPrefix}-description`}
        labelText="Details"
        placeholder="What happened, and how it affects your training"
        rows={4}
        value={description}
        invalid={tried && Boolean(problems.description)}
        invalidText={problems.description ?? undefined}
        onChange={(event) => setDescription(event.target.value)}
      />

      {error && (
        <InlineNotification kind="error" lowContrast hideCloseButton title={editing ? 'Not saved.' : 'Not sent.'} subtitle={error} />
      )}

      <div className="mws-form__actions">
        {onCancel && (
          <Button kind="secondary" size="md" onClick={onCancel} disabled={sending}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="md" disabled={sending}>
          {sending ? (editing ? 'Saving...' : 'Sending...') : editing ? 'Save changes' : 'Send challenge'}
        </Button>
      </div>
    </form>
  )
}

export default SupportForm
