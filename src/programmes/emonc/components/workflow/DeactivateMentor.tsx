import { useState } from 'react'
import { Button, InlineNotification, Modal } from '@carbon/react'

import { deactivateMentor } from '../../services/workflow.service.ts'

interface DeactivateMentorProps {
  mentorId: string
  mentorName: string
  assignmentId: string | null
  onDeactivated: () => void
}

// County Mentor / RH: stop a mentor from signing in. Their records are kept.
function DeactivateMentor({ mentorId, mentorName, assignmentId, onDeactivated }: DeactivateMentorProps) {
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function handleDeactivate() {
    setSaving(true)
    setError('')
    try {
      await deactivateMentor(mentorId, assignmentId)
      setDone(true)
      setConfirming(false)
      onDeactivated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The account could not be deactivated.')
    } finally {
      setSaving(false)
    }
  }

  if (done) {
    return <p role="status">{mentorName}'s account is deactivated.</p>
  }

  return (
    <>
      <Button kind="danger--tertiary" size="md" onClick={() => setConfirming(true)}>
        Deactivate account
      </Button>

      {confirming && (
        <Modal
          open
          danger
          alert
          size="sm"
          modalHeading={`Deactivate ${mentorName}?`}
          primaryButtonText={saving ? 'Deactivating...' : 'Deactivate'}
          secondaryButtonText="Go back"
          primaryButtonDisabled={saving}
          onRequestClose={() => setConfirming(false)}
          onRequestSubmit={() => void handleDeactivate()}
        >
          <p>
            They will no longer be able to sign in. Their cohorts, assessments and history are kept. Only a system
            administrator can turn the account back on.
          </p>
          {error && (
            <InlineNotification kind="error" lowContrast hideCloseButton title="The account was not deactivated" subtitle={error} />
          )}
        </Modal>
      )}
    </>
  )
}

export default DeactivateMentor
