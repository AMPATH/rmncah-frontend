import { useState } from 'react'
import { Button } from '@carbon/react'

import ConfirmDialog from '../../features/mentor/components/cohorts/ConfirmDialog'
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
  const [done, setDone] = useState(false)

  async function handleDeactivate() {
    await deactivateMentor(mentorId, assignmentId)
    setDone(true)
    setConfirming(false)
    onDeactivated()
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
        <ConfirmDialog
          danger
          title={`Deactivate ${mentorName}?`}
          action="Deactivate"
          onClose={() => setConfirming(false)}
          onConfirm={handleDeactivate}
        >
          <p>
            They will no longer be able to sign in. Their cohorts, assessments and history are kept. Only a system
            administrator can turn the account back on.
          </p>
        </ConfirmDialog>
      )}
    </>
  )
}

export default DeactivateMentor
