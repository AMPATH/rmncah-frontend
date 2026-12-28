import { useEffect, useState } from 'react'
import { InlineNotification, SkeletonText, TextInput } from '@carbon/react'

import { formatLabel } from '../../features/county-mentor/components/shared/labels'
import { StatTiles } from '../../features/county-mentor/components/shared/PageParts'
import RecordTable from '../../features/county-mentor/components/shared/RecordTable'
import { dateQuery, getCountyFeedbackChallenges } from '../../services/workflow.service.ts'
import type { CountCount, FeedbackChallengesReport as Report } from '../../services/workflow.service.ts'
import ReportDownloads from './ReportDownloads'

interface FeedbackChallengesReportProps {
  assignmentId: string | null
  canExport: boolean
}

function Breakdown({ title, items }: { title: string; items: CountCount[] }) {
  return (
    <RecordTable
      title={title}
      rows={items}
      rowId={(item) => item.label}
      empty="Nothing recorded."
      columns={[
        { key: 'label', header: title.endsWith('category') ? 'Category' : 'Status', value: (item) => formatLabel(item.label) },
        { key: 'count', header: 'Number', onPhone: true, value: (item) => item.count },
      ]}
    />
  )
}

// County Mentor / RH: feedback, challenges and follow-up actions in the county.
function FeedbackChallengesReport({ assignmentId, canExport }: FeedbackChallengesReportProps) {
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getCountyFeedbackChallenges(assignmentId, startDate, endDate)
      .then((data) => {
        if (!cancelled) {
          setReport(data)
          setError('')
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'The report could not be loaded.')
      })
    return () => {
      cancelled = true
    }
  }, [assignmentId, startDate, endDate])

  const query = dateQuery(startDate, endDate)

  return (
    <section aria-label="Feedback and challenges report">
      <div className="county-page__section-header">
        <div className="county-page__buttons">
          <TextInput
            id="report-from"
            type="date"
            labelText="From"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => setStartDate(event.target.value)}
          />
          <TextInput
            id="report-to"
            type="date"
            labelText="To"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </div>
        {canExport && (
          <ReportDownloads
            assignmentId={assignmentId}
            fileName="emonc-county-feedback-challenges"
            paths={{
              pdf: `/emonc/reports/feedback-challenges/county/pdf${query}`,
              xlsx: `/emonc/reports/feedback-challenges/county/export${query}`,
            }}
          />
        )}
      </div>

      {error ? (
        <InlineNotification kind="error" lowContrast hideCloseButton title="The report could not be loaded" subtitle={error} />
      ) : !report ? (
        <SkeletonText paragraph lineCount={5} />
      ) : (
        <>
          <StatTiles
            label="Feedback and challenge totals"
            stats={[
              { label: 'Feedback received', value: report.totalFeedback, detail: `${report.pendingFeedbackReview} waiting for review` },
              { label: 'Challenges reported', value: report.totalChallenges, detail: `${report.pendingChallengeReview} waiting for review` },
              { label: 'Not resolved', value: report.unresolvedChallenges, detail: 'Challenges still open' },
              { label: 'Follow-up actions', value: report.totalChallengeActions, detail: `${report.overdueChallengeActions} overdue` },
            ]}
          />
          <div className="county-page__columns">
            <Breakdown title="Challenges by category" items={report.challengesByCategory} />
            <Breakdown title="Challenges by status" items={report.challengesByStatus} />
            <Breakdown title="Feedback by status" items={report.feedbackByStatus} />
          </div>
        </>
      )}
    </section>
  )
}

export default FeedbackChallengesReport
