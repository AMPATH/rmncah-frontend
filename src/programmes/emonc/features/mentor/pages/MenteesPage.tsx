import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button, DataTableSkeleton, InlineNotification } from '@carbon/react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import MenteeSummary from '../components/mentees/MenteeSummary'
import MenteeFilters from '../components/mentees/MenteeFilters'
import MenteeTable from '../components/mentees/MenteeTable'
import MenteeProgressDetails from '../components/mentees/MenteeProgressDetails'

import { findMentorAssignmentId } from '../services/mentor-cohort.service'
import { getMentorMenteeDirectory } from '../services/mentor-mentee-directory.service'
import type { MentorMenteeDirectory } from '../services/mentor-mentee-directory.service'

import '../styles/mentor-mentees.scss'

interface MenteesPageProps {
  title: string
}

const MISSING_ASSIGNMENT_ERROR = 'Your account has no active EmONC Mentor assignment.'

function MenteesPage({ title }: MenteesPageProps) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const assignmentId = findMentorAssignmentId(user)

  const [directory, setDirectory] = useState<MentorMenteeDirectory | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [search, setSearch] = useState('')
  const [cohort, setCohort] = useState('All cohorts')
  const [facility, setFacility] = useState('All facilities')
  const [status, setStatus] = useState('All statuses')

  // The open mentee is kept in the address, so learning plans can link to it.
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get('mentee')

  useEffect(() => {
    if (!assignmentId) return
    let active = true

    getMentorMenteeDirectory(assignmentId)
      .then((result) => {
        if (active) setDirectory(result)
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load your assigned mentees.')
        }
      })

    return () => {
      active = false
    }
  }, [assignmentId, reloadKey])

  function reload() {
    setDirectory(null)
    setLoadError('')
    setReloadKey((key) => key + 1)
  }

  const error = assignmentId ? loadError : MISSING_ASSIGNMENT_ERROR
  const mentees = useMemo(() => directory?.mentees ?? [], [directory])
  const selectedMentee = mentees.find((mentee) => mentee.id === selectedId)

  const cohortOptions = useMemo(
    () => Array.from(new Set(directory?.cohortNames ?? [])).sort(),
    [directory],
  )
  const facilityOptions = useMemo(
    () => Array.from(new Set(mentees.flatMap((mentee) => mentee.facilityNames))).sort(),
    [mentees],
  )

  const filteredMentees = useMemo(() => {
    const term = search.trim().toLowerCase()

    return mentees.filter(
      (mentee) =>
        [mentee.name, mentee.email, ...mentee.facilityNames, ...mentee.cohortNames].some((text) =>
          text.toLowerCase().includes(term),
        ) &&
        (cohort === 'All cohorts' || mentee.cohortNames.includes(cohort)) &&
        (facility === 'All facilities' || mentee.facilityNames.includes(facility)) &&
        (status === 'All statuses' || mentee.status === status),
    )
  }, [mentees, search, cohort, facility, status])

  function clearFilters() {
    setSearch('')
    setCohort('All cohorts')
    setFacility('All facilities')
    setStatus('All statuses')
  }

  return (
    <div className="mentor-mentees">
      <header className="mentor-mentees__header">
        <p className="mentor-mentees__eyebrow">MENTOR WORKSPACE</p>
        <h1>{title}</h1>
        <p>Follow the learning progress of the mentees in your cohorts.</p>
      </header>

      {error && (
        <div className="mentor-mentees__feedback">
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title="Mentees could not be loaded."
            subtitle={error}
          />
          {assignmentId && (
            <Button kind="tertiary" size="sm" onClick={reload}>
              Try again
            </Button>
          )}
        </div>
      )}

      {!error && !directory && (
        <div role="status" aria-label="Loading assigned mentees">
          <DataTableSkeleton columnCount={6} rowCount={5} showHeader={false} showToolbar={false} />
        </div>
      )}

      {!error && directory && (
        <>
          {directory.warnings.length > 0 && (
            <div className="mentor-mentees__feedback">
              <InlineNotification
                kind="warning"
                lowContrast
                hideCloseButton
                title="Some progress is unavailable."
                subtitle={directory.warnings.join(' ')}
              />
              <Button kind="tertiary" size="sm" onClick={reload}>
                Try again
              </Button>
            </div>
          )}

          <MenteeSummary mentees={mentees} totalCohorts={directory.cohortNames.length} />

          <section className="mentor-mentees__directory">
            <div className="mentor-mentees__section-header">
              <div>
                <h2>Mentee progress</h2>
                <p>Active mentees in your cohorts. Select a column heading to sort.</p>
              </div>
              <span className="mentor-mentees__count">
                {filteredMentees.length} {filteredMentees.length === 1 ? 'mentee' : 'mentees'}
              </span>
            </div>

            <MenteeFilters
              search={search}
              cohort={cohort}
              facility={facility}
              status={status}
              cohortOptions={cohortOptions}
              facilityOptions={facilityOptions}
              onSearchChange={setSearch}
              onCohortChange={setCohort}
              onFacilityChange={setFacility}
              onStatusChange={setStatus}
              onClear={clearFilters}
            />

            <MenteeTable
              mentees={filteredMentees}
              hasFilters={mentees.length > 0}
              onViewMentee={(id) => setSearchParams({ mentee: id })}
            />
          </section>

          {selectedMentee && (
            <MenteeProgressDetails
              key={selectedMentee.id}
              mentee={selectedMentee}
              onClose={() => setSearchParams({})}
            />
          )}
          {selectedId && !selectedMentee && (
            <InlineNotification
              kind="info"
              lowContrast
              title="Mentee not found."
              subtitle="This mentee is not an active member of your cohorts."
              onCloseButtonClick={() => setSearchParams({})}
            />
          )}
        </>
      )}
    </div>
  )
}

export default MenteesPage
