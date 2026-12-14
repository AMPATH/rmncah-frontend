
import { Button, Tag } from '@carbon/react'
import type { MentorMenteeProgress } from '../../services/mentor-mentee-progress.service.ts'

interface AssessmentTableProps {
  assessments: MentorMenteeProgress[]
  onView: (assessment: MentorMenteeProgress) => void
}

function getStatusType(status: MentorMenteeProgress['status']) {
  switch (status) {
    case 'Completed':
      return 'green'
    case 'In progress':
      return 'blue'
    case 'Not started':
      return 'purple'
    default:
      return 'gray'
  }
}

function formatDate(value: string | null): string {
  if (!value) return '—'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-GB')
}

export default function AssessmentTable({
  assessments,
  onView,
}: AssessmentTableProps) {
  if (assessments.length === 0) {
    return (
      <div className="assessment-empty">
        <h3>No mentee progress found</h3>
        <p>
          There are no matching learning records for the selected filters.
        </p>
      </div>
    )
  }

  return (
    <div className="assessment-table-wrapper">
      <table className="assessment-table">
        <thead>
          <tr>
            <th>Mentee</th>
            <th>Cohort / Facility</th>
            <th>Progress</th>
            <th>Last updated</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {assessments.map((assessment) => (
            <tr key={assessment.id}>
              <td>
                <strong>{assessment.menteeName}</strong>
              </td>

              <td>
                <div>{assessment.cohortName}</div>
                <small>{assessment.facility ?? '—'}</small>
              </td>

              <td>
                {assessment.progressPercentage === null
                  ? '—'
                  : `${assessment.progressPercentage}%`}
              </td>

              <td>{formatDate(assessment.lastUpdated)}</td>

              <td>
                {assessment.status ? (
                  <Tag type={getStatusType(assessment.status)}>
                    {assessment.status}
                  </Tag>
                ) : (
                  <Tag type="gray">No progress</Tag>
                )}
              </td>

              <td>
                <Button
                  kind="ghost"
                  size="sm"
                  onClick={() => onView(assessment)}
                >
                  View
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
