import { useState } from 'react'

import { deactivateMentor } from '../../services/workflow.service.ts'

import '../../styles/workflow.scss'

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
    return (
      <p className="wf-notice wf-notice--success" role="status">
        {mentorName}'s account is deactivated.
      </p>
    )
  }

  return (
    <>
      <button type="button" className="wf-button wf-button--danger" onClick={() => setConfirming(true)}>
        Deactivate account
      </button>

      {confirming && (
        <div className="wf-overlay" role="presentation">
          <div className="wf-dialog" role="alertdialog" aria-modal="true" aria-labelledby="deactivate-mentor-heading">
            <h3 id="deactivate-mentor-heading">Deactivate {mentorName}?</h3>
            <p>
              They will no longer be able to sign in. Their cohorts, assessments and history are kept. Only a system
              administrator can turn the account back on.
            </p>
            {error && (
              <p className="wf-notice wf-notice--error" role="alert">
                {error}
              </p>
            )}
            <div className="wf-dialog-actions">
              <button type="button" className="wf-button" disabled={saving} onClick={() => setConfirming(false)}>
                Go back
              </button>
              <button type="button" className="wf-button wf-button--primary" disabled={saving} onClick={() => void handleDeactivate()}>
                {saving ? 'Deactivating...' : 'Deactivate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default DeactivateMentor
