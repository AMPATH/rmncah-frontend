import { Button } from '@carbon/react'

import { DetailHeader, Facts } from '../../../county-mentor/components/shared/DetailParts'
import { StatusTag } from '../../../county-mentor/components/shared/PageParts'
import { formatDate, formatLabel, personName } from '../../../county-mentor/components/shared/labels'
import type { MentorFeedbackRecord } from '../../types/mentor-feedback.types'

function FeedbackDetails({ record, onEdit }: { record: MentorFeedbackRecord; onEdit: () => void }) {
  return (
    <>
      <DetailHeader
        title={record.subject}
        subtitle={`Feedback · ${formatLabel(record.category)} · Sent ${formatDate(record.createdAt)}`}
        tag={<StatusTag status={record.status} />}
        action={record.status === 'SUBMITTED' && <Button kind="tertiary" size="md" onClick={onEdit}>Edit feedback</Button>}
      />
      <section className="county-page__text">
        <h2>Your feedback</h2>
        <p>{record.description}</p>
      </section>
      <section className="county-page__text">
        <h2>County Mentor's answer</h2>
        <p>{record.response || (record.status === 'CLOSED' ? 'Closed without an answer.' : 'No answer yet.')}</p>
      </section>
      <Facts
        facts={[
          ['Cohort', record.cohort?.name],
          ['Module', record.trainingModule?.title],
          ['Reviewed by', personName(record.reviewedBy)],
          ['Reviewed on', record.reviewedAt && formatDate(record.reviewedAt)],
        ]}
      />
    </>
  )
}

export default FeedbackDetails
