import { useState } from 'react'
import {
  InlineNotification,
  Modal,
  Select,
  SelectItem,
  TextArea,
  TextInput,
} from '@carbon/react'

import type { BackendAssessmentSection } from '../../../data/assessment-backend.types'

export interface FindingDraft {
  sectionId: string
  questionId: string
  title: string
  description: string
}

interface AddFindingModalProps {
  // Filled in from a gap, or empty for the mentor's own finding.
  initial: FindingDraft
  sections: BackendAssessmentSection[]
  onSave: (draft: FindingDraft) => Promise<void>
  onClose: () => void
}

const TITLE_MAX_LENGTH = 255

export default function AddFindingModal({ initial, sections, onSave, onClose }: AddFindingModalProps) {
  const [draft, setDraft] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const questions =
    sections
      .find((section) => section.id === draft.sectionId)
      ?.questions.filter((question) => question.isAnswerable) ?? []

  function update(changes: Partial<FindingDraft>) {
    setDraft((current) => ({ ...current, ...changes }))
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      await onSave({
        ...draft,
        title: draft.title.trim(),
        description: draft.description.trim(),
      })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The finding could not be saved.')
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      modalHeading="Add finding"
      primaryButtonText={saving ? 'Saving...' : 'Save finding'}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={saving || !draft.title.trim() || !draft.description.trim()}
      onRequestSubmit={() => void save()}
      onRequestClose={() => {
        if (!saving) onClose()
      }}
    >
      <div className="emonc-findings__add-form">
        <TextInput
          id="add-finding-title"
          labelText="Finding title"
          value={draft.title}
          maxLength={TITLE_MAX_LENGTH}
          onChange={(event) => update({ title: event.target.value })}
        />
        <TextArea
          id="add-finding-description"
          labelText="Description"
          rows={5}
          value={draft.description}
          onChange={(event) => update({ description: event.target.value })}
        />
        <Select
          id="add-finding-section"
          labelText="Section (optional)"
          value={draft.sectionId}
          onChange={(event) => update({ sectionId: event.target.value, questionId: '' })}
        >
          <SelectItem value="" text="Not linked to a section" />
          {sections.map((section) => (
            <SelectItem key={section.id} value={section.id} text={section.title} />
          ))}
        </Select>
        {draft.sectionId && (
          <Select
            id="add-finding-question"
            labelText="Question (optional)"
            value={draft.questionId}
            onChange={(event) => update({ questionId: event.target.value })}
          >
            <SelectItem value="" text="Not linked to a question" />
            {questions.map((question) => (
              <SelectItem key={question.id} value={question.id} text={question.question.trim()} />
            ))}
          </Select>
        )}
        {error && (
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title="The finding was not saved."
            subtitle={error}
          />
        )}
      </div>
    </Modal>
  )
}
