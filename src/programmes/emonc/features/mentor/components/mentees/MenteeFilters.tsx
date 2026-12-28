import { Button, Dropdown, Search } from '@carbon/react'

interface MenteeFiltersProps {
  search: string
  cohort: string
  facility: string
  status: string
  cohortOptions: string[]
  facilityOptions: string[]
  onSearchChange: (value: string) => void
  onCohortChange: (value: string) => void
  onFacilityChange: (value: string) => void
  onStatusChange: (value: string) => void
  onClear: () => void
}

const statusOptions = ['All statuses', 'Not started', 'In progress', 'Completed']

export default function MenteeFilters({
  search,
  cohort,
  facility,
  status,
  cohortOptions,
  facilityOptions,
  onSearchChange,
  onCohortChange,
  onFacilityChange,
  onStatusChange,
  onClear,
}: MenteeFiltersProps) {
  const cohorts = [
    { id: 'All cohorts', text: 'All cohorts' },
    ...cohortOptions.map((name) => ({ id: name, text: name })),
  ]

  const facilities = [
    { id: 'All facilities', text: 'All facilities' },
    ...facilityOptions.map((name) => ({ id: name, text: name })),
  ]

  return (
    <div className="mentee-filters">
      <div className="mentee-filters__search">
        <Search
          id="mentee-search"
          labelText="Search mentees"
          placeholder="Search by name, email, facility or cohort"
          value={search}
          onChange={(event) => onSearchChange(event.currentTarget.value)}
          size="lg"
        />
      </div>

      <div className="mentee-filters__dropdown">
        <Dropdown
          id="mentee-cohort-filter"
          titleText="Cohort"
          label="All cohorts"
          items={cohorts}
          itemToString={(item) => item?.text ?? ''}
          selectedItem={cohorts.find((item) => item.id === cohort) ?? cohorts[0]}
          onChange={({ selectedItem }) => {
            if (selectedItem) onCohortChange(selectedItem.id)
          }}
        />
      </div>

      <div className="mentee-filters__dropdown">
        <Dropdown
          id="mentee-facility-filter"
          titleText="Facility"
          label="All facilities"
          items={facilities}
          itemToString={(item) => item?.text ?? ''}
          selectedItem={
            facilities.find((item) => item.id === facility) ?? facilities[0]
          }
          onChange={({ selectedItem }) => {
            if (selectedItem) onFacilityChange(selectedItem.id)
          }}
        />
      </div>

      <div className="mentee-filters__dropdown">
        <Dropdown
          id="mentee-status-filter"
          titleText="Progress status"
          label="All statuses"
          items={statusOptions}
          selectedItem={status}
          onChange={({ selectedItem }) => onStatusChange(selectedItem ?? 'All statuses')}
        />
      </div>

      <Button
        kind="ghost"
        size="md"
        onClick={onClear}
        disabled={
          search === '' &&
          cohort === 'All cohorts' &&
          facility === 'All facilities' &&
          status === 'All statuses'
        }
      >
        Clear filters
      </Button>
    </div>
  )
}
