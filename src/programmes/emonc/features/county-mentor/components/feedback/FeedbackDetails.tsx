import { useState } from 'react'
import { Button, InlineNotification, Modal, Stack, TextArea } from '@carbon/react'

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

  function handleSubmit() {
    if (dialog === 'close') {
      void save(() => countyFeedbackApi.close(record.id), 'The feedback is closed.')
      return
    }
    if (!response.trim()) {
      setError('Write a response first.')
      return
    }
    void save(
      () => countyFeedbackApi.review(record.id, { status: 'RESPONDED', response: response.trim() }),
      'Your response was sent.',
    )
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
        <Modal
          open
          size="sm"
          modalHeading={dialog === 'close' ? 'Close this feedback?' : `Respond to ${personName(record.submittedBy) || 'this feedback'}`}
          primaryButtonText={saving ? 'Saving...' : dialog === 'close' ? 'Close feedback' : 'Send response'}
          secondaryButtonText="Go back"
          primaryButtonDisabled={saving}
          onRequestClose={() => setDialog(null)}
          onRequestSubmit={handleSubmit}
        >
          <Stack gap={5}>
            {errorNotice}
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
          </Stack>
        </Modal>
      )}
    </>
  )
}

export default FeedbackDetails
