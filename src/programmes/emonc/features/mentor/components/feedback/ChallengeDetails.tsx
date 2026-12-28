import { Button } from '@carbon/react'

import { DetailHeader, Facts, RecordLink } from '../../../county-mentor/components/shared/DetailParts'
import { PriorityTag, StatusTag } from '../../../county-mentor/components/shared/PageParts'
import { formatDate, formatLabel, personName } from '../../../county-mentor/components/shared/labels'
import type { MentorActionRecord, MentorChallengeRecord, MentorChallengeStatus } from '../../types/mentor-challenge.types'
import ActionTag from './ActionTag'

// What each status means for the person who reported it.
const NEXT: Record<MentorChallengeStatus, string> = {
  REPORTED: 'Your County Mentor has not looked at it yet. You can still edit it.',
  UNDER_REVIEW: 'Your County Mentor is looking at it.',
  ACKNOWLEDGED: 'Your County Mentor agrees that it is a problem. Work on it starts next.',
  IN_PROGRESS: 'It is being worked on.',
  RESOLVED: 'It is solved. Your County Mentor can still close it or reopen it.',
  CLOSED: 'It is solved and closed.',
  REJECTED: 'Your County Mentor did not take it up. Read the notes for the reason.',
}

interface ChallengeDetailsProps {
  record: MentorChallengeRecord
  // The actions on this challenge that were given to the Mentor.
  actions: MentorActionRecord[]
  onEdit: () => void
  onOpenAction: (id: string) => void
}

function ChallengeDetails({ record, actions, onEdit, onOpenAction }: ChallengeDetailsProps) {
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
        action={record.status === 'REPORTED' && <Button kind="tertiary" size="md" onClick={onEdit}>Edit challenge</Button>}
      />
      <section className="county-page__text">
        <h2>Where it is now</h2>
        <p>{NEXT[record.status]}</p>
      </section>
      <section className="county-page__text">
        <h2>What you reported</h2>
        <p>{record.description}</p>
      </section>
      {record.reviewNotes && (
        <section className="county-page__text">
          <h2>County Mentor's notes</h2>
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
          ['Facility', record.facility?.name],
          ['Cohort', record.cohort?.name],
          ['Module', record.trainingModule?.title],
          ['Reviewed by', personName(record.reviewedBy)],
          ['Reviewed on', record.reviewedAt && formatDate(record.reviewedAt)],
          ['Resolved on', record.resolvedAt && formatDate(record.resolvedAt)],
        ]}
      />
      {actions.length > 0 && (
        <section className="county-page__section" aria-label="Your actions">
          <div className="county-page__section-header">
            <h2>Your actions</h2>
          </div>
          <ul className="county-page__list">
            {actions.map((action) => (
              <li key={action.id}>
                <div>
                  <RecordLink onClick={() => onOpenAction(action.id)}>{action.title}</RecordLink>
                  <p>Due {formatDate(action.dueDate)}</p>
                </div>
                <div className="county-page__buttons"><ActionTag action={action} /></div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

export default ChallengeDetails
