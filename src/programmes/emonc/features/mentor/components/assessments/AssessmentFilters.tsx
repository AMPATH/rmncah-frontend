
import { Search, Button } from '@carbon/react'

interface AssessmentFiltersProps {
  searchTerm: string
  selectedCohort: string
  selectedStatus: string
  cohortOptions: string[]
  onSearchChange: (value: string) => void
  onCohortChange: (value: string) => void
  onStatusChange: (value: string) => void
  onClear: () => void
}

export default function AssessmentFilters({
  searchTerm,
  selectedCohort,
  selectedStatus,
  cohortOptions,
  onSearchChange,
  onCohortChange,
  onStatusChange,
  onClear,
}: AssessmentFiltersProps) {
  const hasFilters =
    searchTerm !== '' ||
    selectedCohort !== 'All cohorts' ||
    selectedStatus !== 'All statuses'

  return (
    <section className="assessment-filters">
      <div className="assessment-filters__search">
        <Search
          size="lg"
          labelText="Search mentees"
          placeholder="Search mentee or facility"
          value={searchTerm}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>

      <div className="assessment-filters__field">
        <label htmlFor="assessment-cohort">Cohort</label>
        <select
          id="assessment-cohort"
          value={selectedCohort}
          onChange={(event) => onCohortChange(event.target.value)}
        >
          <option>All cohorts</option>
          {cohortOptions.map((cohort) => (
            <option key={cohort} value={cohort}>
              {cohort}
            </option>
          ))}
        </select>
      </div>

      <div className="assessment-filters__field">
        <label htmlFor="assessment-status">Learning status</label>
        <select
          id="assessment-status"
          value={selectedStatus}
          onChange={(event) => onStatusChange(event.target.value)}
        >
          <option>All statuses</option>
          <option value="Not started">Not started</option>
          <option value="In progress">In progress</option>
          <option value="Completed">Completed</option>
          <option value="Status unavailable">Status unavailable</option>
        </select>
      </div>

      <div className="assessment-filters__clear">
        <Button
          kind="ghost"
          size="md"
          disabled={!hasFilters}
          onClick={onClear}
        >
          Clear filters
        </Button>
      </div>
    </section>
  )
}
