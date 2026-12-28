import { useState } from 'react'
import { Button, InlineNotification, Modal, Stack, TextArea } from '@carbon/react'

import { DetailHeader, Facts } from '../../../county-mentor/components/shared/DetailParts'
import { formatDate, personName } from '../../../county-mentor/components/shared/labels'
import { handInAction } from '../../services/mentor-challenge.service'
import type { MentorActionRecord } from '../../types/mentor-challenge.types'
import { errorText } from '../cohorts/cohortHelpers'
import ActionTag from './ActionTag'
import { isToDo } from './supportHelpers'

interface ActionDetailsProps {
  action: MentorActionRecord
  onSaved: (message: string) => void
}

// One action from the County Mentor: read it, do it, then hand it in.
function ActionDetails({ action, onSaved }: ActionDetailsProps) {
  const [open, setOpen] = useState(false)
  // When it was sent back, the Mentor carries on from what they wrote before.
  const [notes, setNotes] = useState(action.completionNotes ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit() {
    if (!notes.trim()) {
      setError('Say what you did first.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await handInAction(action.id, notes.trim())
      setOpen(false)
      onSaved('The action was handed in. Your County Mentor will check it.')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DetailHeader
        title={action.title}
        subtitle={`Action · Due ${formatDate(action.dueDate)}`}
        tag={<ActionTag action={action} />}
        action={isToDo(action) && <Button size="md" onClick={() => setOpen(true)}>Hand in</Button>}
      />
      {action.reviewNotes && (
        <section className="county-page__text">
          <h2>{action.status === 'NEEDS_REVISION' ? 'What still needs to be done' : "County Mentor's notes"}</h2>
          <p>{action.reviewNotes}</p>
        </section>
      )}
      <section className="county-page__text">
        <h2>What to do</h2>
        <p>{action.description}</p>
      </section>
      {action.expectedOutcome && (
        <section className="county-page__text">
          <h2>Expected outcome</h2>
          <p>{action.expectedOutcome}</p>
        </section>
      )}
      {action.completionNotes && (
        <section className="county-page__text">
          <h2>What you handed in</h2>
          <p>{action.completionNotes}</p>
        </section>
      )}
      <Facts
        facts={[
          ['Challenge', action.challenge?.title],
          ['Given by', personName(action.createdBy)],
          ['Handed in on', action.submittedAt && formatDate(action.submittedAt)],
        ]}
      />
      {open && (
        <Modal
          open
          size="sm"
          modalHeading="Hand in this action?"
          primaryButtonText={saving ? 'Saving...' : 'Hand in'}
          secondaryButtonText="Go back"
          primaryButtonDisabled={saving}
          onRequestClose={() => setOpen(false)}
          onRequestSubmit={() => void handleSubmit()}
        >
          <Stack gap={5}>
            <p>Your County Mentor checks it, then accepts it or sends it back.</p>
            <TextArea
              id="action-notes"
              data-modal-primary-focus
              labelText="What did you do?"
              rows={5}
              maxLength={5000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={error} />}
          </Stack>
        </Modal>
      )}
    </>
  )
}

export default ActionDetails
