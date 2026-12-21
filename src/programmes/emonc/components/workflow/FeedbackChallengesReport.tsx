import { useEffect, useState } from 'react'

import { dateQuery, getCountyFeedbackChallenges } from '../../services/workflow.service.ts'
import type { CountCount, FeedbackChallengesReport as Report } from '../../services/workflow.service.ts'
import ReportDownloads from './ReportDownloads'

import '../../styles/workflow.scss'

interface FeedbackChallengesReportProps {
  assignmentId: string | null
}

function label(value: string): string {
  const lower = value.replace(/_/g, ' ').toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

function Breakdown({ title, items }: { title: string; items: CountCount[] }) {
  return (
    <div className="wf-item">
      <strong>{title}</strong>
      {items.length === 0 ? (
        <p className="wf-empty">Nothing recorded.</p>
      ) : (
        <table className="wf-table">
          <tbody>
            {items.map((item) => (
              <tr key={item.label}>
                <td>{label(item.label)}</td>
                <td style={{ textAlign: 'right' }}>{item.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

// County Mentor / RH: feedback, challenges and follow-up actions in the county.
function FeedbackChallengesReport({ assignmentId }: FeedbackChallengesReportProps) {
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
  const tiles: [string, number | undefined][] = [
    ['Feedback received', report?.totalFeedback],
    ['Feedback waiting for review', report?.pendingFeedbackReview],
    ['Challenges reported', report?.totalChallenges],
    ['Challenges waiting for review', report?.pendingChallengeReview],
    ['Challenges not resolved', report?.unresolvedChallenges],
    ['Follow-up actions', report?.totalChallengeActions],
    ['Actions overdue', report?.overdueChallengeActions],
  ]

  return (
    <section className="wf-block" aria-labelledby="county-feedback-challenges-heading">
      <div className="wf-heading">
        <div>
          <h3 id="county-feedback-challenges-heading">Feedback and challenges</h3>
          <p>Feedback, challenges and follow-up actions in your county.</p>
        </div>
        <ReportDownloads
          assignmentId={assignmentId}
          fileName="emonc-county-feedback-challenges"
          paths={{
            pdf: `/emonc/reports/feedback-challenges/county/pdf${query}`,
            xlsx: `/emonc/reports/feedback-challenges/county/export${query}`,
          }}
        />
      </div>

      <div className="wf-give">
        <label>
          From
          <input type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} />
        </label>
      </div>

      {error ? (
        <p className="wf-notice wf-notice--error" role="alert">
          {error}
        </p>
      ) : !report ? (
        <p className="wf-state">Loading report...</p>
      ) : (
        <>
          <ul className="wf-list wf-tiles">
            {tiles.map(([name, value]) => (
              <li key={name} className="wf-item">
                <span className="wf-meta">{name}</span>
                <strong className="wf-tile-value">{value ?? 0}</strong>
              </li>
            ))}
          </ul>
          <div className="wf-columns">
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
