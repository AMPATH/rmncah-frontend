import { useState } from 'react'
import { Button, InlineNotification, TextArea } from '@carbon/react'

import { reviewCohortSubmission } from '../../../../services/cohort-submission.service.ts'
import type { CohortSubmission } from '../../../../services/cohort-submission.service.ts'
import ConfirmDialog from '../../../mentor/components/cohorts/ConfirmDialog'
import { RecordLink } from '../shared/DetailParts'
import { formatDate } from '../shared/labels'
import { StatusTag } from '../shared/PageParts'
import RecordTable from '../shared/RecordTable'
import CertificationDialog from './CertificationDialog'

interface SubmittedCohortsProps {
  submissions: CohortSubmission[]
  error: string
  assignmentId: string
  onOpenCohort: (cohortId: string) => void
  onChanged: () => void
}

interface Review {
  submission: CohortSubmission
  decision: 'APPROVED' | 'RETURNED'
}

// Completed cohorts sent by mentors: approve or return them, then record the MOH certification.
function SubmittedCohorts({ submissions, error, assignmentId, onOpenCohort, onChanged }: SubmittedCohortsProps) {
  const [review, setReview] = useState<Review | null>(null)
  const [comments, setComments] = useState('')
  const [certifying, setCertifying] = useState<CohortSubmission | null>(null)
  const [message, setMessage] = useState('')

  const waiting = submissions.filter((item) => item.status === 'SUBMITTED')
  const reviewed = submissions.filter((item) => item.status !== 'SUBMITTED')
  const approving = review?.decision === 'APPROVED'

  function openReview(submission: CohortSubmission, decision: Review['decision']) {
    setComments('')
    setReview({ submission, decision })
  }

  function finish(done: string) {
    setReview(null)
    setCertifying(null)
    setMessage(done)
    onChanged()
  }

  async function handleReview({ submission, decision }: Review) {
    if (decision === 'RETURNED' && !comments.trim()) throw new Error('Write what the mentor needs to correct.')
    await reviewCohortSubmission(submission.id, decision, comments, assignmentId)
    finish(decision === 'APPROVED' ? `${submission.cohort} was approved.` : `${submission.cohort} was returned to the mentor.`)
  }

  return (
    <>
      {error && <InlineNotification kind="error" lowContrast hideCloseButton title="The submitted cohorts could not be loaded" subtitle={error} />}
      {message && <InlineNotification kind="success" role="status" lowContrast title={message} onCloseButtonClick={() => setMessage('')} />}

      <section aria-label="Waiting for your review">
        <p className="county-page__intro">
          Open a cohort to check its mentees and progress, then approve it or return it to the mentor for correction.
        </p>
        {waiting.length === 0 ? (
          !error && <p className="county-page__empty">No cohorts waiting for review.</p>
        ) : (
          <ul className="county-page__list">
            {waiting.map((item) => (
              <li key={item.id} aria-label={item.cohort}>
                <div>
                  <RecordLink onClick={() => onOpenCohort(item.cohortId)}>{item.cohort}</RecordLink>
                  <p>{[item.mentor && `Mentor: ${item.mentor}`, item.facility].filter(Boolean).join(' · ')}</p>
                  {item.notes && <p>{item.notes}</p>}
                  <p>Submitted {formatDate(item.submittedAt)}</p>
                </div>
                <div className="county-page__buttons">
                  <Button size="sm" onClick={() => openReview(item, 'APPROVED')}>Approve</Button>
                  <Button size="sm" kind="tertiary" onClick={() => openReview(item, 'RETURNED')}>Return</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {reviewed.length > 0 && (
        <div className="county-page__section">
          <RecordTable
            title="Reviewed cohorts"
            description="After you approve a cohort, record here what MOH decides about the mentor's certificate."
            rows={reviewed}
            rowId={(item) => item.id}
            empty="No reviewed cohorts yet."
            columns={[
              {
                key: 'cohort',
                header: 'Cohort',
                value: (item) => item.cohort,
                cell: (item) => (
                  <span className="county-table__name">
                    <RecordLink onClick={() => onOpenCohort(item.cohortId)}>{item.cohort}</RecordLink>
                    <span>{item.mentor}</span>
                  </span>
                ),
              },
              {
                key: 'reviewed',
                header: 'Reviewed',
                value: (item) => item.reviewedAt,
                cell: (item) => (
                  <span className="county-table__name">
                    {formatDate(item.reviewedAt)}
                    {item.reviewedBy && <span>by {item.reviewedBy}</span>}
                  </span>
                ),
              },
              { key: 'decision', header: 'Decision', value: (item) => item.status, cell: (item) => <StatusTag status={item.status} /> },
              {
                key: 'certification',
                header: 'MOH certification',
                value: (item) => item.certification?.status ?? null,
                cell: (item) => {
                  if (item.certification) {
                    return (
                      <span className="county-table__name">
                        <StatusTag status={item.certification.status} />
                        {item.certification.status === 'CERTIFIED' && <span>{item.certification.certificateNumber}</span>}
                      </span>
                    )
                  }
                  return <span className="county-page__muted">{item.status === 'APPROVED' ? 'Not started' : '–'}</span>
                },
              },
              {
                key: 'action',
                header: 'Action',
                value: () => null,
                notSortable: true,
                onPhone: true,
                cell: (item) =>
                  item.status === 'APPROVED' && (
                    <Button size="sm" kind="ghost" onClick={() => setCertifying(item)}>
                      {item.certification ? 'Update certification' : 'Record certification'}
                    </Button>
                  ),
              },
            ]}
          />
        </div>
      )}

      {review && (
        <ConfirmDialog
          title={`${approving ? 'Approve' : 'Return'} ${review.submission.cohort}?`}
          action={approving ? 'Approve cohort' : 'Return to mentor'}
          onConfirm={() => handleReview(review)}
          onClose={() => setReview(null)}
        >
          <TextArea
            id="submission-comments"
            labelText={approving ? 'Comments (optional)' : 'What needs to be corrected?'}
            rows={3}
            maxLength={2000}
            value={comments}
            onChange={(event) => setComments(event.target.value)}
          />
        </ConfirmDialog>
      )}
      {certifying && (
        <CertificationDialog
          submission={certifying}
          assignmentId={assignmentId}
          onSaved={() => finish(`The certification of ${certifying.mentor || 'the mentor'} was saved.`)}
          onClose={() => setCertifying(null)}
        />
      )}
    </>
  )
}

export default SubmittedCohorts
