import { useState } from 'react'
import { Button, InlineNotification, Modal, Select, SelectItem, Stack, TextArea } from '@carbon/react'

import ChallengeActions from '../../../../components/workflow/ChallengeActions'
import { countyChallengesApi } from '../../services/county-challenges.api'
import type { CountyChallengePriority, CountyChallengeRecord, CountyChallengeStatus } from '../../types/feedback.types'
import { DetailHeader, Facts } from '../shared/DetailParts'
import { formatDate, formatLabel, personName } from '../shared/labels'
import { PriorityTag, StatusTag } from '../shared/PageParts'

// The next steps the backend accepts from each status.
const nextSteps: Record<CountyChallengeStatus, CountyChallengeStatus[]> = {
  REPORTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['ACKNOWLEDGED', 'REJECTED'],
  ACKNOWLEDGED: ['IN_PROGRESS', 'REJECTED'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: [],
  REJECTED: [],
}

const stepLabels: Partial<Record<CountyChallengeStatus, string>> = {
  UNDER_REVIEW: 'Start the review',
  ACKNOWLEDGED: 'Agree that it is a problem',
  IN_PROGRESS: 'Start working on it',
  RESOLVED: 'Mark as resolved',
  CLOSED: 'Close it',
  REJECTED: 'Reject it',
}

const priorities: CountyChallengePriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

interface ChallengeDetailsProps {
  record: CountyChallengeRecord
  // Called after a change, so the page can load the records again.
  onSaved: (message: string) => void
  onActionReviewed: () => void
}

interface Review {
  status: CountyChallengeStatus
  priority: CountyChallengePriority
  notes: string
  resolution: string
}

// One reported challenge: move it to its next step, and give follow-up actions.
function ChallengeDetails({ record, onSaved, onActionReviewed }: ChallengeDetailsProps) {
  const [review, setReview] = useState<Review | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const steps = nextSteps[record.status]

  function openReview() {
    setError('')
    setReview({
      status: steps[0],
      priority: record.priority,
      notes: record.reviewNotes ?? '',
      resolution: record.resolutionSummary ?? '',
    })
  }

  async function handleSave() {
    if (!review) return
    if (review.status === 'RESOLVED' && !review.resolution.trim()) {
      setError('Say how it was resolved first.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await countyChallengesApi.review(record.id, {
        status: review.status,
        priority: review.priority,
        ...(review.notes.trim() ? { reviewNotes: review.notes.trim() } : {}),
        ...(review.status === 'RESOLVED' ? { resolutionSummary: review.resolution.trim() } : {}),
      })
      setReview(null)
      onSaved(`The challenge is now: ${formatLabel(review.status).toLowerCase()}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DetailHeader
        title={record.title}
        subtitle={`Challenge · ${formatLabel(record.category)} · Reported ${formatDate(record.createdAt)}`}
        tag={
          <>
            <StatusTag status={record.status} />
            <PriorityTag priority={record.priority} />
          </>
        }
        action={steps.length > 0 && <Button size="md" onClick={openReview}>Review challenge</Button>}
      />

      <section className="county-page__text">
        <h2>What happened</h2>
        <p>{record.description}</p>
      </section>
      {record.reviewNotes && (
        <section className="county-page__text">
          <h2>Review notes</h2>
          <p>{record.reviewNotes}</p>
        </section>
      )}
      {record.resolutionSummary && (
        <section className="county-page__text">
          <h2>How it was resolved</h2>
          <p>{record.resolutionSummary}</p>
        </section>
      )}
      <Facts
        facts={[
          ['Reported by', personName(record.reportedBy)],
          ['Facility', record.facility?.name],
          ['Cohort', record.cohort?.name],
          ['Module', record.trainingModule?.title],
          ['Reviewed by', personName(record.reviewedBy)],
          ['Resolved on', record.resolvedAt && formatDate(record.resolvedAt)],
        ]}
      />

      <ChallengeActions
        challengeId={record.id}
        assignmentId={null}
        canAdd={!['RESOLVED', 'CLOSED', 'REJECTED'].includes(record.status)}
        assignees={[{ id: record.reportedById, name: `${personName(record.reportedBy)} (reported it)` }]}
        onReviewed={onActionReviewed}
      />

      {review && (
        <Modal
          open
          size="sm"
          modalHeading="Review challenge"
          primaryButtonText={saving ? 'Saving...' : 'Save'}
          secondaryButtonText="Go back"
          primaryButtonDisabled={saving}
          onRequestClose={() => setReview(null)}
          onRequestSubmit={() => void handleSave()}
        >
          <Stack gap={5}>
            {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={error} />}
            <Select
              id="challenge-next-step"
              labelText="Next step"
              helperText={`Now: ${formatLabel(record.status).toLowerCase()}`}
              value={review.status}
              onChange={(event) => setReview({ ...review, status: event.target.value as CountyChallengeStatus })}
            >
              {steps.map((step) => <SelectItem key={step} value={step} text={stepLabels[step] ?? formatLabel(step)} />)}
            </Select>
            <Select
              id="challenge-priority"
              labelText="Priority"
              value={review.priority}
              onChange={(event) => setReview({ ...review, priority: event.target.value as CountyChallengePriority })}
            >
              {priorities.map((priority) => <SelectItem key={priority} value={priority} text={formatLabel(priority)} />)}
            </Select>
            {review.status === 'RESOLVED' && (
              <TextArea
                id="challenge-resolution"
                labelText="How was it resolved?"
                rows={3}
                maxLength={5000}
                value={review.resolution}
                onChange={(event) => setReview({ ...review, resolution: event.target.value })}
              />
            )}
            <TextArea
              id="challenge-notes"
              labelText="Notes (optional)"
              rows={3}
              maxLength={2000}
              value={review.notes}
              onChange={(event) => setReview({ ...review, notes: event.target.value })}
            />
          </Stack>
        </Modal>
      )}
    </>
  )
}

export default ChallengeDetails
