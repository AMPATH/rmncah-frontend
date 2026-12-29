import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button, InlineNotification, TextArea } from '@carbon/react'

import { useCohortSubmissions } from '../../../../hooks/useCohortSubmissions.ts'
import { submitCohort } from '../../../../services/cohort-submission.service.ts'
import type { CohortSubmission as Submission } from '../../../../services/cohort-submission.service.ts'
import { Facts } from '../../../county-mentor/components/shared/DetailParts'
import { StatusTag } from '../../../county-mentor/components/shared/PageParts'
import { formatDate } from '../../../county-mentor/components/shared/labels'
import type { MyCohort } from '../../services/mentor-cohort.service'
import ConfirmDialog from './ConfirmDialog'

function progressNote(progressByMentee: MyCohort['progressByMentee']): string {
  const progress = Object.values(progressByMentee)
  const unfinished = progress.filter((value) => value === null || value < 100).length
  if (unfinished === 0) return ''
  if (progress.every((value) => value === null)) return 'No learning progress is recorded for this cohort.'
  return `${unfinished} of ${progress.length} mentees have not finished all their modules.`
}

function submissionFacts(submission: Submission): [string, ReactNode][] {
  const { status, certification } = submission
  const facts: [string, ReactNode][] = [
    ['Submitted', formatDate(submission.submittedAt)],
    ['Your notes', submission.notes],
  ]
  if (status !== 'SUBMITTED') {
    const decision = status === 'APPROVED' ? 'Approved' : 'Returned'
    facts.push([decision, formatDate(submission.reviewedAt)])
    facts.push([`${decision} by`, submission.reviewedBy])
  }
  if (status === 'APPROVED') {
    facts.push(['Comments', submission.reviewComments])
    facts.push(['MOH certification', certification ? <StatusTag status={certification.status} /> : 'Not started'])
  }
  if (certification?.status === 'CERTIFIED') {
    facts.push(['Certificate number', certification.certificateNumber])
    facts.push(['Issued', formatDate(certification.issuedAt)])
  }
  if (certification?.notes) facts.push(['MOH notes', certification.notes])
  return facts
}

// Sends a completed cohort to the County Mentor and shows what they decided.
function CohortSubmission({ cohort, assignmentId }: { cohort: MyCohort; assignmentId: string }) {
  const { items, error, reload } = useCohortSubmissions('mine', assignmentId)
  const [submitting, setSubmitting] = useState(false)
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState('')

  // The backend does not have submissions yet, or they are still loading.
  if (!items) return null
  if (error) {
    return <InlineNotification kind="error" lowContrast hideCloseButton title="The submission could not be loaded" subtitle={error} />
  }

  const cohortId = String(cohort.id)
  const latest = items.find((item) => item.cohortId === cohortId)
  const isReturned = latest?.status === 'RETURNED'
  const action = isReturned ? 'Submit again' : 'Submit to County Mentor'
  const warning = progressNote(cohort.progressByMentee)

  return (
    <section className="county-page__section" aria-label="Submission to the County Mentor">
      <div className="county-page__section-header">
        <div>
          <div className="county-page__title">
            <h2>Submission to the County Mentor</h2>
            {latest && <StatusTag status={latest.status} />}
          </div>
          {!latest && <p>Submit the finished cohort for approval. After that, the County Mentor works with MOH on your certificate.</p>}
          {latest?.status === 'SUBMITTED' && <p>The County Mentor has not reviewed it yet.</p>}
        </div>
        {(!latest || isReturned) && <Button size="md" onClick={() => setSubmitting(true)}>{action}</Button>}
      </div>

      {message && <InlineNotification kind="success" role="status" lowContrast title={message} onCloseButtonClick={() => setMessage('')} />}
      {isReturned && (
        <InlineNotification kind="warning" lowContrast hideCloseButton title="Returned for correction." subtitle={latest.reviewComments} />
      )}

      {latest && <Facts facts={submissionFacts(latest)} />}

      {submitting && (
        <ConfirmDialog
          title={`${action}?`}
          action={action}
          onClose={() => setSubmitting(false)}
          onConfirm={async () => {
            await submitCohort(cohortId, notes, assignmentId)
            setSubmitting(false)
            setNotes('')
            setMessage('The cohort was submitted to the County Mentor.')
            reload()
          }}
        >
          {warning && <InlineNotification kind="warning" lowContrast hideCloseButton title={warning} subtitle="You can still submit the cohort." />}
          <TextArea
            id="submission-notes"
            labelText={isReturned ? 'What did you correct? (optional)' : 'Notes for the County Mentor (optional)'}
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </ConfirmDialog>
      )}
    </section>
  )
}

export default CohortSubmission
