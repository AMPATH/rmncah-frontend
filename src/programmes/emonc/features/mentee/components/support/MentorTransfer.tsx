import { useState } from 'react'
import { Button, InlineNotification, Select, SelectItem, TextArea } from '@carbon/react'

import { Empty, Panel, Status } from '../ui/MenteeUi'
import { formatDate, type Tone } from '../ui/menteeFormat'
import {
  transferReasons,
  type MentorTransfer as Transfer,
  type TransferReason,
  type TransferStatus,
} from '../../services/transfer.service.ts'

interface MentorTransferProps {
  // Null when the requests could not be loaded.
  transfers: Transfer[] | null
  mentorName: string | null
  cohortName: string | null
  onRequest: (reason: TransferReason, description: string) => Promise<void>
}

const DESCRIPTION_LIMIT = 2000

const transferTone: Record<TransferStatus, Tone> = {
  Waiting: 'amber',
  Approved: 'green',
  'Not approved': 'red',
}

// Asking to move to another mentor at the same facility. The county mentor
// decides; only one request can wait at a time.
function MentorTransfer({ transfers, mentorName, cohortName, onRequest }: MentorTransferProps) {
  const [reason, setReason] = useState<TransferReason | ''>('')
  const [description, setDescription] = useState('')
  const [tried, setTried] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const waiting = transfers?.some((item) => item.status === 'Waiting') ?? false
  const problems = {
    reason: reason ? null : 'Choose a reason.',
    description: description.trim() ? null : 'Explain why you want to change mentor.',
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setTried(true)
    if (!reason || problems.description || sending) return
    setSending(true)
    setError(null)
    try {
      await onRequest(reason, description.trim())
      setReason('')
      setDescription('')
      setTried(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your request could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Panel id="mentee-mentor-transfer" title="Change mentor">
      <div className="mws-panel__body mws-transfer__intro">
        <p>
          {mentorName ? (
            <>
              Your mentor is <strong>{mentorName}</strong>
              {cohortName ? ` (${cohortName})` : ''}. You can ask to move to another mentor at your facility. Your
              county mentor decides.
            </>
          ) : (
            'You can ask to change mentor once you are in an active cohort.'
          )}
        </p>
      </div>

      {transfers === null ? (
        <Empty title="Not available">
          <p>Your requests to change mentor could not be loaded.</p>
        </Empty>
      ) : (
        transfers.length > 0 && (
          <ul className="mws-list mws-transfer__list">
            {transfers.map((item) => (
              <li key={item.id}>
                <div className="mws-list__main">
                  <strong>{item.reasonLabel}</strong>
                  <p>
                    Asked {formatDate(item.requestedAt, 'short')}
                    {item.status === 'Approved' && item.newMentor ? ` · now with ${item.newMentor}` : ''}
                    {item.status === 'Approved' && !item.newMentor && item.toCohort ? ` · moved to ${item.toCohort}` : ''}
                  </p>
                  {item.reviewComments && <p className="mws-quote">{item.reviewComments}</p>}
                </div>
                <Status tone={transferTone[item.status]}>{item.status}</Status>
              </li>
            ))}
          </ul>
        )
      )}

      {mentorName && transfers !== null && (
        waiting ? (
          <div className="mws-panel__body mws-hint">
            <p>Your request is waiting for your county mentor. You can ask again once it has been decided.</p>
          </div>
        ) : (
          <form className="mws-form mws-transfer__form" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <Select
              id="mentee-transfer-reason"
              labelText="Reason"
              value={reason}
              invalid={tried && Boolean(problems.reason)}
              invalidText={problems.reason ?? undefined}
              onChange={(event) => setReason(event.target.value as TransferReason | '')}
            >
              <SelectItem value="" text="Choose a reason" />
              {transferReasons.map((option) => (
                <SelectItem key={option.value} value={option.value} text={option.label} />
              ))}
            </Select>
            <TextArea
              id="mentee-transfer-description"
              labelText="Tell your county mentor more"
              rows={3}
              value={description}
              maxLength={DESCRIPTION_LIMIT}
              invalid={tried && Boolean(problems.description)}
              invalidText={problems.description ?? undefined}
              onChange={(event) => setDescription(event.target.value)}
            />
            {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not sent." subtitle={error} />}
            <div className="mws-form__actions">
              <Button type="submit" size="md" disabled={sending}>
                {sending ? 'Sending...' : 'Ask to change mentor'}
              </Button>
            </div>
          </form>
        )
      )}
    </Panel>
  )
}

export default MentorTransfer
