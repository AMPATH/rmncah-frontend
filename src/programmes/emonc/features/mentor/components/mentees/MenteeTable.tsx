import { Button } from '@carbon/react'
import { View } from '@carbon/icons-react'

import type { MentorAssignedMentee } from '../../types/mentor.types'

interface MenteeTableProps {
  mentees: MentorAssignedMentee[]
  onViewMentee: (mentee: MentorAssignedMentee) => void
}

export default function MenteeTable({
  mentees,
  onViewMentee,
}: MenteeTableProps) {
  if (mentees.length === 0) {
    return (
      <div className="mentee-table__empty">
        <h3>No assigned mentees found</h3>
        <p>
          No mentees are currently associated with your cohorts or match
          the selected filters.
        </p>
      </div>
    )
  }

  return (
    <div className="mentee-table-wrapper">
      <table className="mentee-table">
        <thead>
          <tr>
            <th>Mentee</th>
            <th>Email</th>
            <th>Assigned cohorts</th>
            <th>Facility</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {mentees.map((mentee) => (
            <tr key={mentee.id}>
              <td>
                <div className="mentee-table__person">
                  <strong>{mentee.name}</strong>
                </div>
              </td>

              <td>{mentee.email}</td>
              <td>{mentee.cohortNames.join(', ')}</td>
              <td>
                {mentee.facilityNames.length > 0
                  ? mentee.facilityNames.join(', ')
                  : '—'}
              </td>

              <td>
                <Button
                  kind="ghost"
                  size="sm"
                  renderIcon={View}
                  onClick={() => onViewMentee(mentee)}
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
