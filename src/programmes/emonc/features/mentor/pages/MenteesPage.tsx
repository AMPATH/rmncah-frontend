import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@carbon/react'
import { ArrowLeft } from '@carbon/icons-react'

import MenteeSummary from '../components/mentees/MenteeSummary'
import MenteeFilters from '../components/mentees/MenteeFilters'
import MenteeTable from '../components/mentees/MenteeTable'

import {
  getCohortMentees,
  getMyCohorts,
} from '../services/mentor-cohort.service'

import type { MentorAssignedMentee } from '../types/mentor.types'

import MenteeHistory from '../../../components/workflow/MenteeHistory'

import '../styles/mentor-mentees.scss'

interface MenteesPageProps {
  title: string
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Unable to load your assigned mentees.'
}

async function fetchMentorMentees() {
  const cohorts = await getMyCohorts()

  const memberships = await Promise.all(
    cohorts.map(async (assignedCohort) => {
      const members = await getCohortMentees(assignedCohort.id)

      return members.map(({ mentee }) => ({
        mentee,
        cohortName: assignedCohort.name,
        facilityName: assignedCohort.facility,
      }))
    }),
  )

  const byMenteeId = new Map<string, MentorAssignedMentee>()

  memberships.flat().forEach(
    ({ mentee, cohortName, facilityName }) => {
      const existing = byMenteeId.get(mentee.id)

      if (existing) {
        if (!existing.cohortNames.includes(cohortName)) {
          existing.cohortNames.push(cohortName)
        }

        if (
          facilityName &&
          facilityName !== 'Unknown facility' &&
          !existing.facilityNames.includes(facilityName)
        ) {
          existing.facilityNames.push(facilityName)
        }

        return
      }

      byMenteeId.set(mentee.id, {
        id: mentee.id,
        name: `${mentee.firstName} ${mentee.lastName}`.trim(),
        email: mentee.email,
        cohortNames: [cohortName],
        facilityNames:
          facilityName && facilityName !== 'Unknown facility'
            ? [facilityName]
            : [],
      })
    },
  )

  return {
    mentees: Array.from(byMenteeId.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    assignedCohortCount: cohorts.length,
    assignedCohortNames: cohorts.map(
      (assignedCohort) => assignedCohort.name,
    ),
  }
}

function MenteesPage({ title }: MenteesPageProps) {
  const [mentees, setMentees] = useState<MentorAssignedMentee[]>([])
  const [assignedCohortCount, setAssignedCohortCount] = useState(0)
  const [assignedCohortNames, setAssignedCohortNames] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [cohort, setCohort] = useState('All cohorts')
  const [facility, setFacility] = useState('All facilities')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [selectedMentee, setSelectedMentee] =
    useState<MentorAssignedMentee | null>(null)

  const loadMentees = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const result = await fetchMentorMentees()
      setMentees(result.mentees)
      setAssignedCohortCount(result.assignedCohortCount)
      setAssignedCohortNames(result.assignedCohortNames)
    } catch (loadError) {
      setMentees([])
      setAssignedCohortCount(0)
      setAssignedCohortNames([])
      setError(errorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    fetchMentorMentees()
      .then((result) => {
        if (!active) return

        setMentees(result.mentees)
        setAssignedCohortCount(result.assignedCohortCount)
        setAssignedCohortNames(result.assignedCohortNames)
      })
      .catch((loadError: unknown) => {
        if (!active) return

        setMentees([])
        setAssignedCohortCount(0)
        setAssignedCohortNames([])
        setError(errorMessage(loadError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const cohortOptions = useMemo(
    () => [...assignedCohortNames].sort(),
    [assignedCohortNames],
  )

  const facilityOptions = useMemo(
    () =>
      Array.from(
        new Set(mentees.flatMap((mentee) => mentee.facilityNames)),
      ).sort(),
    [mentees],
  )

  const filteredMentees = useMemo(() => {
    const term = search.trim().toLowerCase()

    return mentees.filter((mentee) => {
      const matchesSearch =
        term === '' ||
        mentee.name.toLowerCase().includes(term) ||
        mentee.email.toLowerCase().includes(term) ||
        mentee.facilityNames.some((facility) =>
          facility.toLowerCase().includes(term),
        ) ||
        mentee.cohortNames.some((name) =>
          name.toLowerCase().includes(term),
        )

      const matchesCohort =
        cohort === 'All cohorts' ||
        mentee.cohortNames.includes(cohort)
      const matchesFacility =
        facility === 'All facilities' ||
        mentee.facilityNames.includes(facility)

      return matchesSearch && matchesCohort && matchesFacility
    })
  }, [mentees, search, cohort, facility])

  return (
    <div className="mentor-mentees">
      <header className="mentor-mentees__header">
        <div>
          <p className="mentor-mentees__eyebrow">MENTOR WORKSPACE</p>
          <h1>{title}</h1>
          <p>
            View the mentees currently assigned to your mentorship cohorts.
          </p>
        </div>

      </header>

      {!error && !loading && (
        <MenteeSummary totalMentees={mentees.length} totalCohorts={assignedCohortCount} />
      )}

      {error && (
        <div className="mentor-mentees__feedback" role="alert">
          <p>{error}</p>
          <Button
            kind="tertiary"
            size="sm"
            onClick={() => void loadMentees()}
          >
            Retry
          </Button>
        </div>
      )}

      <section className="mentor-mentees__directory">
        <div className="mentor-mentees__section-header">
          <div>
            <h2>Mentee directory</h2>
            <p>
              Mentees associated with your assigned cohorts.
            </p>
          </div>

          {!loading && !error && (
            <span className="mentor-mentees__count">
              {filteredMentees.length}{' '}
              {filteredMentees.length === 1 ? 'mentee' : 'mentees'}
            </span>
          )}
        </div>

        <MenteeFilters
          search={search}
          cohort={cohort}
          facility={facility}
          cohortOptions={cohortOptions}
          facilityOptions={facilityOptions}
          onSearchChange={setSearch}
          onCohortChange={setCohort}
          onFacilityChange={setFacility}
        />

        {loading ? (
          <div className="mentee-table__empty" aria-live="polite">
            <p>Loading assigned mentees...</p>
          </div>
        ) : !error ? (
          <MenteeTable
            mentees={filteredMentees}
            onViewMentee={setSelectedMentee}
          />
        ) : null}
      </section>

      {selectedMentee && (
        <section className="mentee-details">
          <div className="mentee-details__header">
            <div>
              <Button
                kind="ghost"
                size="sm"
                renderIcon={ArrowLeft}
                onClick={() => setSelectedMentee(null)}
              >
                Back to mentees
              </Button>

              <h2>{selectedMentee.name}</h2>
              <p>{selectedMentee.email}</p>
            </div>

            <Button
              kind="tertiary"
              size="sm"
              onClick={() => setHistoryOpen(true)}
            >
              Cohort history
            </Button>
          </div>

          {historyOpen && (
            <MenteeHistory
              menteeId={selectedMentee.id}
              menteeName={selectedMentee.name}
              onClose={() => setHistoryOpen(false)}
            />
          )}

          <div className="mentee-details__grid">
            <article>
              <span>Assigned cohorts</span>
              <strong>{selectedMentee.cohortNames.join(', ')}</strong>
            </article>

            {selectedMentee.facilityNames.length > 0 && (
              <article>
                <span>Facilities</span>
                <strong>{selectedMentee.facilityNames.join(', ')}</strong>
              </article>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

export default MenteesPage
