import { useCallback, useEffect, useState } from 'react'

import { getCountyTransferRequests, getOpenCohorts, reviewTransferRequest } from '../../services/workflow.service.ts'
import type { CohortOption, TransferRequest } from '../../services/workflow.service.ts'

import '../../styles/workflow.scss'

interface TransferRequestsProps {
  assignmentId: string | null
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
function TransferRequests({ assignmentId }: TransferRequestsProps) {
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
    setCohorts(open)
    setError('')
  }

  useEffect(() => {
    let cancelled = false
    fetchAll()
      .then(([list, open]) => {
        if (cancelled) return
        setRequests(list)
        setCohorts(open)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'The requests could not be loaded.')
      })
    return () => {
      cancelled = true
    }
  }, [fetchAll])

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
      await load()
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'The review could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const choices = review ? cohorts.filter((cohort) => cohort.id !== review.request.currentCohortId) : []

  return (
    <section className="wf-block" aria-labelledby="transfer-requests-heading">
      <div className="wf-heading">
        <div>
          <h3 id="transfer-requests-heading">Mentor change requests</h3>
          <p>Mentees in your county asking to move to another mentor. Their progress moves with them.</p>
        </div>
        <span className="wf-count">{requests?.length ?? 0}</span>
      </div>

      {message && (
        <p className="wf-notice wf-notice--success" role="status">
          {message}
        </p>
      )}

      {error ? (
        <p className="wf-notice wf-notice--error" role="alert">
          {error}
        </p>
      ) : requests === null ? (
        <p className="wf-state">Loading requests...</p>
      ) : requests.length === 0 ? (
        <p className="wf-empty">No requests waiting for review.</p>
      ) : (
        <ul className="wf-list">
          {requests.map((request) => (
            <li key={request.id} className="wf-item" aria-label={`Request from ${request.menteeName}`}>
              <div className="wf-item-head">
                <div>
                  <strong>{request.menteeName}</strong>
                  <span className="wf-meta">
                    {[request.currentCohort, request.currentMentor && `Mentor: ${request.currentMentor}`, request.facility].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <div className="wf-actions">
                  <button
                    type="button"
                    className="wf-button wf-button--primary"
                    onClick={() => {
                      setReviewError('')
                      setReview({ request, decision: 'APPROVED', cohortId: '', comments: '' })
                    }}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="wf-button wf-button--danger"
                    onClick={() => {
                      setReviewError('')
                      setReview({ request, decision: 'REJECTED', cohortId: '', comments: '' })
                    }}
                  >
                    Turn down
                  </button>
                </div>
              </div>
              <p>
                <strong>{label(request.reason)}</strong>
                {request.description && `: ${request.description}`}
              </p>
              <span className="wf-meta">Asked {formatDate(request.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}

      {review && (
        <div className="wf-overlay" role="presentation">
          <div className="wf-dialog" role="dialog" aria-modal="true" aria-labelledby="transfer-review-heading">
            <h3 id="transfer-review-heading">
              {review.decision === 'APPROVED' ? 'Approve' : 'Turn down'} request from {review.request.menteeName}
            </h3>
            {reviewError && (
              <p className="wf-notice wf-notice--error" role="alert">
                {reviewError}
              </p>
            )}
            {review.decision === 'APPROVED' && (
              <label className="wf-field">
                Move to cohort
                <select value={review.cohortId} onChange={(event) => setReview({ ...review, cohortId: event.target.value })}>
                  <option value="">{choices.length === 0 ? 'No other open cohorts' : 'Choose a cohort'}</option>
                  {choices.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {[cohort.name, cohort.mentor, cohort.facility].filter(Boolean).join(' · ')}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="wf-field">
              {review.decision === 'APPROVED' ? 'Comments (optional)' : 'Reason'}
              <textarea rows={3} maxLength={2000} value={review.comments} onChange={(event) => setReview({ ...review, comments: event.target.value })} />
            </label>
            <div className="wf-dialog-actions">
              <button type="button" className="wf-button" disabled={saving} onClick={() => setReview(null)}>
                Go back
              </button>
              <button type="button" className="wf-button wf-button--primary" disabled={saving} onClick={() => void handleReview()}>
                {saving ? 'Saving...' : review.decision === 'APPROVED' ? 'Approve and move' : 'Turn down'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default TransferRequests
