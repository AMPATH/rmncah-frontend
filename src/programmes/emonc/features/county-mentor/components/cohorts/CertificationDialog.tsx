import { useState } from 'react'
import { Select, SelectItem, TextArea, TextInput } from '@carbon/react'

import { recordCertification } from '../../../../services/cohort-submission.service.ts'
import type { Certification, CertificationStatus, CohortSubmission } from '../../../../services/cohort-submission.service.ts'
import ConfirmDialog from '../../../mentor/components/cohorts/ConfirmDialog'
import { today } from '../../../mentor/components/cohorts/cohortHelpers'

interface CertificationDialogProps {
  submission: CohortSubmission
  assignmentId: string
  onSaved: () => void
  onClose: () => void
}

const EMPTY: Certification = { status: 'REQUESTED', certificateNumber: '', issuedAt: '', notes: '' }

// MOH has no account in the system, so the County Mentor records its answer here.
function CertificationDialog({ submission, assignmentId, onSaved, onClose }: CertificationDialogProps) {
  const [values, setValues] = useState(submission.certification ?? EMPTY)
  const set = (changes: Partial<Certification>) => setValues({ ...values, ...changes })

  async function handleSave() {
    if (values.status === 'CERTIFIED') {
      if (!values.certificateNumber.trim() || !values.issuedAt) throw new Error('Enter the certificate number and the date it was issued.')
      if (values.issuedAt > today()) throw new Error('The certificate cannot be issued in the future.')
    }
    if (values.status === 'NOT_CERTIFIED' && !values.notes.trim()) throw new Error('Write why the mentor was not certified.')
    await recordCertification(submission.id, values, assignmentId)
    onSaved()
  }

  return (
    <ConfirmDialog
      title={`MOH certification of ${submission.mentor || 'the mentor'}`}
      action="Save"
      onConfirm={handleSave}
      onClose={onClose}
    >
      <Select
        id="certification-status"
        labelText="Status"
        value={values.status}
        onChange={(event) => set({ status: event.target.value as CertificationStatus })}
      >
        <SelectItem value="REQUESTED" text="Requested from MOH" />
        <SelectItem value="CERTIFIED" text="Certified" />
        <SelectItem value="NOT_CERTIFIED" text="Not certified" />
      </Select>
      {values.status === 'CERTIFIED' && (
        <>
          <TextInput
            id="certificate-number"
            labelText="Certificate number"
            maxLength={100}
            value={values.certificateNumber}
            onChange={(event) => set({ certificateNumber: event.target.value })}
          />
          <TextInput
            id="certificate-date"
            type="date"
            labelText="Date issued"
            max={today()}
            value={values.issuedAt}
            onChange={(event) => set({ issuedAt: event.target.value })}
          />
        </>
      )}
      <TextArea
        id="certification-notes"
        labelText={values.status === 'NOT_CERTIFIED' ? 'Reason' : 'Notes (optional)'}
        rows={3}
        maxLength={2000}
        value={values.notes}
        onChange={(event) => set({ notes: event.target.value })}
      />
    </ConfirmDialog>
  )
}

export default CertificationDialog
