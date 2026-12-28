import { useCallback, useEffect, useState } from 'react'
import { Button, InlineNotification, Modal, Select, SelectItem, SkeletonText, Stack, TextArea } from '@carbon/react'

import { getCountyTransferRequests, getOpenCohorts, reviewTransferRequest } from '../../services/workflow.service.ts'
import type { CohortOption, TransferRequest } from '../../services/workflow.service.ts'

import '../../features/county-mentor/styles/county-mentor.scss'

interface TransferRequestsProps {
  assignmentId: string | null
  // Tells the page how many are waiting, for the tab.
  onCount?: (count: number) => void
  // Called after a decision, so the page can load its lists again.
  onReviewed?: () => void
}

interface Review {
  request: TransferRequest
  decision: 'APPROVED' | 'REJECTED'
  cohortId: string
  comments: string
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

function label(value: string): string {
  const lower = value.toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

// County Mentor / RH: pending requests from mentees to change mentor.
function TransferRequests({ assignmentId, onCount, onReviewed }: TransferRequestsProps) {
  const [requests, setRequests] = useState<TransferRequest[] | null>(null)
  const [cohorts, setCohorts] = useState<CohortOption[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [review, setReview] = useState<Review | null>(null)
  const [reviewError, setReviewError] = useState('')
  const [saving, setSaving] = useState(false)

  const fetchAll = useCallback(
    () => Promise.all([getCountyTransferRequests(assignmentId), getOpenCohorts(assignmentId).catch(() => [])]),
    [assignmentId],
  )

  async function load() {
    const [list, open] = await fetchAll()
    setRequests(list)
    onCount?.(list.length)
    setCohorts(open)
    setError('')
  }

  useEffect(() => {
    let cancelled = false
    fetchAll()
      .then(([list, open]) => {
        if (cancelled) return
        setRequests(list)
        onCount?.(list.length)
        setCohorts(open)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'The requests could not be loaded.')
      })
    return () => {
      cancelled = true
    }
  }, [fetchAll, onCount])

  async function handleReview() {
    if (!review) return
    if (review.decision === 'APPROVED' && !review.cohortId) {
      setReviewError('Choose the cohort to move the mentee to.')
      return
    }
    if (review.decision === 'REJECTED' && !review.comments.trim()) {
      setReviewError('Give the mentee a reason for turning the request down.')
      return
    }
    setSaving(true)
    setReviewError('')
    try {
      await reviewTransferRequest(
        review.request.id,
        { status: review.decision, approvedCohortId: review.cohortId, reviewComments: review.comments },
        assignmentId,
      )
      setMessage(
        review.decision === 'APPROVED'
          ? `${review.request.menteeName} was moved to the new cohort.`
          : `The request from ${review.request.menteeName} was turned down.`,
      )
      setReview(null)
      onReviewed?.()
      await load()
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'The review could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  // The backend only accepts a move to another mentor's cohort at the same facility.
  const current = cohorts.find((cohort) => cohort.id === review?.request.currentCohortId)
  const choices = cohorts.filter(
    (cohort) =>
      current &&
      cohort.id !== current.id &&
      cohort.facilityId === current.facilityId &&
      cohort.mentorId !== current.mentorId,
  )

  function openReview(request: TransferRequest, decision: Review['decision']) {
    setReviewError('')
    setReview({ request, decision, cohortId: '', comments: '' })
  }

  if (error) {
    return <InlineNotification kind="error" lowContrast hideCloseButton title="The requests could not be loaded" subtitle={error} />
  }
  if (!requests) return <SkeletonText paragraph lineCount={3} />

  const approving = review?.decision === 'APPROVED'

  return (
    <section aria-label="Transfer requests">
      {message && (
        <InlineNotification kind="success" role="status" lowContrast title={message} onCloseButtonClick={() => setMessage('')} />
      )}

      {requests.length === 0 ? (
        <p className="county-page__empty">No requests waiting for review.</p>
      ) : (
        <>
          <p className="county-page__intro">These mentees asked to move to another mentor. Their progress moves with them.</p>
          <ul className="county-page__list">
            {requests.map((request) => (
              <li key={request.id} aria-label={`Request from ${request.menteeName}`}>
                <div>
                  <strong>{request.menteeName}</strong>
                  <p>
                    {[request.currentCohort, request.currentMentor && `Mentor: ${request.currentMentor}`, request.facility]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p>
                    {label(request.reason)}
                    {request.description && `: ${request.description}`}
                  </p>
                  <p>Asked {formatDate(request.createdAt)}</p>
                </div>
                <div className="county-page__buttons">
                  <Button size="sm" onClick={() => openReview(request, 'APPROVED')}>Approve</Button>
                  <Button size="sm" kind="danger--tertiary" onClick={() => openReview(request, 'REJECTED')}>Turn down</Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {review && (
        <Modal
          open
          size="sm"
          danger={!approving}
          modalHeading={`${approving ? 'Approve' : 'Turn down'} the request from ${review.request.menteeName}`}
          primaryButtonText={saving ? 'Saving...' : approving ? 'Approve and move' : 'Turn down'}
          secondaryButtonText="Go back"
          primaryButtonDisabled={saving}
          onRequestClose={() => setReview(null)}
          onRequestSubmit={() => void handleReview()}
        >
          <Stack gap={5}>
            {reviewError && (
              <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={reviewError} />
            )}
            {approving && (
              <Select
                id="transfer-cohort"
                labelText="Move to cohort"
                helperText="Only cohorts of another mentor at the same facility."
                value={review.cohortId}
                onChange={(event) => setReview({ ...review, cohortId: event.target.value })}
              >
                <SelectItem value="" text={choices.length === 0 ? 'No other mentor has an open cohort here' : 'Choose a cohort'} />
                {choices.map((cohort) => (
                  <SelectItem key={cohort.id} value={cohort.id} text={[cohort.name, cohort.mentor].filter(Boolean).join(' · ')} />
                ))}
              </Select>
            )}
            <TextArea
              id="transfer-comments"
              labelText={approving ? 'Comments (optional)' : 'Reason'}
              rows={3}
              maxLength={2000}
              value={review.comments}
              onChange={(event) => setReview({ ...review, comments: event.target.value })}
            />
          </Stack>
        </Modal>
      )}
    </section>
  )
}

export default TransferRequests
