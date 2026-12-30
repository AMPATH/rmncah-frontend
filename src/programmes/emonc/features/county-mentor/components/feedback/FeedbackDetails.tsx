import { useState } from 'react'
import { Button, InlineNotification, TextArea } from '@carbon/react'
import { Reply } from '@carbon/icons-react'

import ConfirmDialog from '../../../mentor/components/cohorts/ConfirmDialog'
import { countyFeedbackApi } from '../../services/county-feedback.api'
import type { CountyFeedbackRecord } from '../../types/feedback.types'
import { DetailHeader, Facts } from '../shared/DetailParts'
import { formatDate, formatLabel, personName } from '../shared/labels'
import { StatusTag } from '../shared/PageParts'

interface FeedbackDetailsProps {
  record: CountyFeedbackRecord
  // Called after a change, so the page can load the records again.
  onSaved: (message: string) => void
}

// One piece of feedback: read it, answer it, close it.
function FeedbackDetails({ record, onSaved }: FeedbackDetailsProps) {
  const [dialog, setDialog] = useState<'respond' | 'close' | null>(null)
  const [response, setResponse] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const isWaiting = record.status === 'SUBMITTED' || record.status === 'UNDER_REVIEW'

  async function save(request: () => Promise<unknown>, message: string) {
    setSaving(true)
    setError('')
    try {
      await request()
      setDialog(null)
      onSaved(message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.')
    } finally {
      setSaving(false)
    }
  }

  function openDialog(next: 'respond' | 'close') {
    setError('')
    setDialog(next)
  }

  // The dialog shows the error when this fails.
  async function handleSubmit() {
    if (dialog === 'close') {
      await countyFeedbackApi.close(record.id)
    } else {
      if (!response.trim()) throw new Error('Write a response first.')
      await countyFeedbackApi.review(record.id, { status: 'RESPONDED', response: response.trim() })
    }
    setDialog(null)
    onSaved(dialog === 'close' ? 'The feedback is closed.' : 'Your response was sent.')
  }

  const errorNotice = error && (
    <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={error} />
  )

  return (
    <>
      <DetailHeader
        title={record.subject}
        subtitle={`Feedback · ${formatLabel(record.category)} · Sent ${formatDate(record.createdAt)}`}
        tag={<StatusTag status={record.status} />}
        action={
          <div className="county-page__header-actions">
            {record.status === 'SUBMITTED' && (
              <Button
                kind="ghost"
                size="md"
                disabled={saving}
                onClick={() => void save(() => countyFeedbackApi.review(record.id, { status: 'UNDER_REVIEW' }), 'The feedback is now under review.')}
              >
                Mark as under review
              </Button>
            )}
            {record.status !== 'CLOSED' && (
              <Button kind="tertiary" size="md" disabled={saving} onClick={() => openDialog('close')}>Close feedback</Button>
            )}
            {isWaiting && <Button size="md" disabled={saving} onClick={() => openDialog('respond')}>Respond</Button>}
          </div>
        }
      />

      {!dialog && errorNotice}

      <section className="county-page__text">
        <h2>What they said</h2>
        <p>{record.description}</p>
      </section>
      <section className="county-page__text">
        <h2>Your response</h2>
        <p>{record.response || 'No response yet.'}</p>
      </section>
      <Facts
        facts={[
          ['Sent by', personName(record.submittedBy)],
          ['Email', record.submittedBy?.email],
          ['Cohort', record.cohort?.name],
          ['Module', record.trainingModule?.title],
          ['Reviewed by', personName(record.reviewedBy)],
          ['Reviewed on', record.reviewedAt && formatDate(record.reviewedAt)],
        ]}
      />

      {dialog && (
        <ConfirmDialog
          title={dialog === 'close' ? 'Close this feedback?' : `Respond to ${personName(record.submittedBy) || 'this feedback'}`}
          action={dialog === 'close' ? 'Close feedback' : 'Send response'}
          icon={dialog === 'close' ? undefined : Reply}
          onClose={() => setDialog(null)}
          onConfirm={handleSubmit}
        >
          {dialog === 'close' ? (
            <p>
              {isWaiting && 'It has no response yet. '}
              Closed feedback cannot be answered or opened again.
            </p>
          ) : (
            <TextArea
              id="feedback-response"
              labelText="Your response"
              rows={5}
              value={response}
              onChange={(event) => setResponse(event.target.value)}
            />
          )}
        </ConfirmDialog>
      )}
    </>
  )
}

export default FeedbackDetails
