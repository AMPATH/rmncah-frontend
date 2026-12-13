
import { Button, ProgressBar, Tag } from '@carbon/react'
import { View } from '@carbon/icons-react'

import type {
  MentorCohortReportListItem,
} from '../../services/mentor-cohort-report.service'

interface CohortSubmissionTableProps {
  reports: MentorCohortReportListItem[]
  onView: (cohortId: string) => void
}

function getStatusType(status: string) {
  switch (status) {
    case 'COMPLETED':
      return 'green'
    case 'ACTIVE':
      return 'blue'
    case 'PAUSED':
      return 'warm-gray'
    case 'DRAFT':
      return 'cool-gray'
    case 'CANCELLED':
      return 'red'
    default:
      return 'gray'
  }
}

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function CohortSubmissionTable({
  reports,
  onView,
}: CohortSubmissionTableProps) {
  if (reports.length === 0) {
    return (
      <div className="cohort-submission-empty">
        <h3>No cohort reports found</h3>
        <p>
          Try changing your search term or cohort status filter.
        </p>
      </div>
    )
  }

  return (
    <div className="cohort-submission-table-wrapper">
      <table className="cohort-submission-table">
        <thead>
          <tr>
            <th>Cohort</th>
            <th>Facility</th>
            <th>Mentees</th>
            <th>Average recorded progress</th>
            <th>Assessment attempts</th>
            <th>Cohort status</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {reports.map(({ cohort, summary }) => {
            const progress = summary.averageProgressPercentage
            const validProgress =
              typeof progress === 'number' &&
              Number.isFinite(progress) &&
              progress >= 0 &&
              progress <= 100

            return (
              <tr key={cohort.id}>
                <td>
                  <div className="submission-cohort-name">
                    <strong>{cohort.name}</strong>
                    <span>
                      {cohort.description || '—'}
                    </span>
                  </div>
                </td>

                <td>—</td>

                <td>{summary.totalMentees}</td>

                <td>
                  {validProgress ? (
                    <div className="submission-progress">
                      <div className="submission-progress__label">
                        <span>Recorded progress</span>
                        <strong>{progress.toFixed(1)}%</strong>
                      </div>

                      <ProgressBar
                        value={progress}
                        max={100}
                        label="Average recorded progress"
                        hideLabel
                      />
                    </div>
                  ) : (
                    '—'
                  )}
                </td>

                <td>{summary.totalAssessmentAttempts}</td>

                <td>
                  <Tag type={getStatusType(cohort.status)}>
                    {formatStatus(cohort.status)}
                  </Tag>
                </td>

                <td>
                  <Button
                    kind="ghost"
                    size="sm"
                    renderIcon={View}
                    iconDescription="View cohort report"
                    hasIconOnly={false}
                    onClick={() => onView(cohort.id)}
                  >
                    View
                  </Button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default CohortSubmissionTable
