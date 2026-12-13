
import { Search } from '@carbon/react'

export type CohortReportStatus =
  | 'All'
  | 'DRAFT'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED'

interface CohortSubmissionFiltersProps {
  searchTerm: string
  selectedStatus: CohortReportStatus
  onSearchChange: (value: string) => void
  onStatusChange: (value: CohortReportStatus) => void
}

const statusOptions: Array<{
  value: CohortReportStatus
  label: string
}> = [
  { value: 'All', label: 'All statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

function CohortSubmissionFilters({
  searchTerm,
  selectedStatus,
  onSearchChange,
  onStatusChange,
}: CohortSubmissionFiltersProps) {
  return (
    <div className="cohort-submission-filters">
      <div className="cohort-submission-filters__search">
        <Search
          size="lg"
          labelText="Search cohort reports"
          placeholder="Search by cohort name"
          value={searchTerm}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>

      <div className="cohort-submission-filters__status">
        <label htmlFor="submission-status-filter">
          Cohort status
        </label>

        <select
          id="submission-status-filter"
          value={selectedStatus}
          onChange={(event) =>
            onStatusChange(event.target.value as CohortReportStatus)
          }
        >
          {statusOptions.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

export default CohortSubmissionFilters
