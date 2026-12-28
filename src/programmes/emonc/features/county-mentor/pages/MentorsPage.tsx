
import { useEffect, useMemo, useState } from 'react'

import {
  Button,
  InlineNotification,
  Search,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
} from '@carbon/react'

import {
  Add,
  View,
  UserMultiple,
} from '@carbon/icons-react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import MentorSummary from '../components/mentors/MentorSummary'
import CreateMentorMenteeModal from '../components/accounts/CreateMentorMenteeModal'
import PendingInvitations from '../components/accounts/PendingInvitations'
import DeactivateMentor from '../../../components/workflow/DeactivateMentor'

import {
  findCountyAssignmentId,
} from '../services/mentor-account.api.ts'

import {
  countyMentorsApi,
} from '../services/county-mentors.api.ts'

import {
  getAcceptedMentors,
} from '../services/pending-invitations.api.ts'

import type {
  CountyMentorRecord,
  CountyMentorsResponse,
} from '../services/county-mentors.api.ts'

import '../styles/county-mentor-mentors.scss'

interface MentorsPageProps {
  title: string
}

// Adds the mentors this county mentor invited who have no cohort yet, so are not in the report.
function withInvitedMentors(
  reported: CountyMentorRecord[],
  invited: Awaited<ReturnType<typeof getAcceptedMentors>>,
): CountyMentorRecord[] {
  const reportedIds = new Set(reported.map((record) => record.mentor.id))

  const missing = invited
    .filter((person) => !reportedIds.has(person.userId))
    .map((person) => ({
      mentor: {
        id: person.userId,
        firstName: person.firstName,
        lastName: person.lastName,
        email: person.email,
        isDeactivated: false,
      },
      totalCohorts: 0,
      activeCohorts: 0,
      completedCohorts: 0,
      totalMentees: 0,
      activeMentees: 0,
      completedMentees: 0,
      totalAssessmentAttempts: 0,
      passedAttempts: 0,
      failedAttempts: 0,
    }))

  return [...missing, ...reported]
}

interface MentorReportState {
  requestKey: string
  mentors: CountyMentorRecord[]
  countyName: string
  error: string
}

const tableHeaders = [
  'Mentor',
  'Total cohorts',
  'Active cohorts',
  'Mentee assignments',
  'Assessment attempts',
  'Actions',
]

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'Unable to load the county mentor report. Please try again.'
}

function formatNumber(value: number): string {
  return value.toLocaleString()
}

function MentorsPage({ title }: MentorsPageProps) {
  const { state } = useAuth()

  const user =
    state.status === 'signedIn'
      ? state.user
      : null

  const userId = user?.id ?? ''
  const countyAssignmentId = findCountyAssignmentId(user)

  const [reportState, setReportState] =
    useState<MentorReportState | null>(null)

  const [reloadKey, setReloadKey] = useState(0)

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [invitationsKey, setInvitationsKey] = useState(0)

  const [searchTerm, setSearchTerm] = useState('')
  const [cohortFilter, setCohortFilter] = useState('all')

  const [selectedMentorId, setSelectedMentorId] =
    useState<string | null>(null)

  const requestKey = countyAssignmentId
    ? `${countyAssignmentId}:${reloadKey}`
    : ''

  // Load the county mentor report.
  useEffect(() => {
    if (!countyAssignmentId) {
      return
    }

    let cancelled = false

    const assignmentId = countyAssignmentId
    const currentRequestKey = `${assignmentId}:${reloadKey}`

    async function loadMentors() {
      try {
        const [response, invited]: [
          CountyMentorsResponse,
          Awaited<ReturnType<typeof getAcceptedMentors>>,
        ] = await Promise.all([
          countyMentorsApi.getMentors(assignmentId),
          // The report still shows if this extra list can't be loaded.
          getAcceptedMentors(userId).catch(() => []),
        ])

        if (cancelled) return

        setReportState({
          requestKey: currentRequestKey,
          mentors: withInvitedMentors(response.mentors, invited),
          countyName: response.county.name,
          error: '',
        })
      } catch (error) {
        if (cancelled) return

        setReportState({
          requestKey: currentRequestKey,
          mentors: [],
          countyName: '',
          error: getErrorMessage(error),
        })
      }
    }

    void loadMentors()

    return () => {
      cancelled = true
    }
  }, [countyAssignmentId, userId, reloadKey])

  // Only use data belonging to the current request.
  const currentReport =
    reportState?.requestKey === requestKey
      ? reportState
      : null

  const mentors = useMemo(
  () => currentReport?.mentors ?? [],
  [currentReport?.mentors],
  )
  const countyName = currentReport?.countyName ?? ''
  const loadError = currentReport?.error ?? ''

  const loading =
    Boolean(countyAssignmentId) && currentReport === null

  // Search and filter the report records.
  const filteredMentors = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return mentors.filter((record) => {
      const mentor = record.mentor

      const fullName =
        `${mentor.firstName} ${mentor.lastName}`.trim()

      const matchesSearch =
        normalizedSearch.length === 0 ||
        fullName.toLowerCase().includes(normalizedSearch) ||
        mentor.email.toLowerCase().includes(normalizedSearch) ||
        mentor.id.toLowerCase().includes(normalizedSearch)

      const matchesCohort =
        cohortFilter === 'all' ||
        (cohortFilter === 'active' && record.activeCohorts > 0) ||
        (cohortFilter === 'completed' && record.completedCohorts > 0)

      return matchesSearch && matchesCohort
    })
  }, [mentors, searchTerm, cohortFilter])

  // Selected mentor details.
  const selectedMentor = useMemo(
    () =>
      mentors.find(
        (record) => record.mentor.id === selectedMentorId,
      ) ?? null,
    [mentors, selectedMentorId],
  )

  const refreshMentors = () => {
    setReloadKey((current) => current + 1)
  }

  const closeDetails = () => {
    setSelectedMentorId(null)
  }

  return (
    <div className="county-mentors">

      {/* PAGE HEADER */}

      <header className="county-mentors__header">
        <div>
          <p className="county-mentors__eyebrow">
            COUNTY MENTORSHIP MANAGEMENT
          </p>

          <h1>{title}</h1>

          <p className="county-mentors__description">
            Monitor mentors, cohort assignments, mentee coverage
            and assessment activity across the county programme.
          </p>

          {countyName && (
            <p className="county-mentors__description">
              County: <strong>{countyName}</strong>
            </p>
          )}
        </div>

        <Button
          renderIcon={Add}
          onClick={() => setIsCreateOpen(true)}
        >
          Add mentor
        </Button>
      </header>

      {/* COUNTY ASSIGNMENT */}

      {!countyAssignmentId && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title="County assignment unavailable"
          subtitle="Your signed-in account does not have an active EmONC County Mentor assignment."
        />
      )}

      {/* API ERROR */}

      {loadError && (
        <div className="county-mentors__error">
          <InlineNotification
            kind="error"
            lowContrast
            title="Unable to load mentors"
            subtitle={loadError}
          />

          <Button
            kind="tertiary"
            size="sm"
            onClick={refreshMentors}
          >
            Retry
          </Button>
        </div>
      )}

      {/* PENDING INVITATIONS */}

      <PendingInvitations
        roleCode="MENTOR"
        reloadKey={invitationsKey}
      />

      {/* SUMMARY */}

      <MentorSummary mentors={mentors} />

      {/* MENTOR DIRECTORY */}

      <section className="county-mentors__directory">

        <div className="county-mentors__section-header">
          <div>
            <h2>Mentor directory</h2>

            <p>
              Mentors with a cohort in your county, and mentors you
              invited who do not have one yet.
            </p>
          </div>

          <span className="county-mentors__result-count">
            {loading
              ? 'Loading mentors...'
              : `${filteredMentors.length} of ${mentors.length} mentors`}
          </span>
        </div>

        {/* SEARCH AND FILTERS */}

        <div className="county-mentors__filters">

          <div className="county-mentors__search">
            <Search
              size="lg"
              labelText="Search mentors"
              placeholder="Search by name, email or ID"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.currentTarget.value)
              }
            />
          </div>

          <div className="county-mentors__filter">
            <Select
              id="mentor-cohort-filter"
              labelText="Cohort activity"
              value={cohortFilter}
              onChange={(event) =>
                setCohortFilter(event.currentTarget.value)
              }
            >
              <SelectItem value="all" text="All mentors" />
              <SelectItem value="active" text="With active cohorts" />
              <SelectItem value="completed" text="With completed cohorts" />
            </Select>
          </div>

        </div>

        {/* MENTOR TABLE */}

        <div className="county-mentors__table-wrapper">
          <Table>
            <TableHead>
              <TableRow>
                {tableHeaders.map((header) => (
                  <TableHeader key={header}>
                    {header}
                  </TableHeader>
                ))}
              </TableRow>
            </TableHead>

            <TableBody>

              {filteredMentors.map((record) => {
                const mentor = record.mentor

                const fullName =
                  `${mentor.firstName} ${mentor.lastName}`.trim()

                const initials =
                  `${mentor.firstName.charAt(0)}${mentor.lastName.charAt(0)}`
                    .toUpperCase()

                return (
                  <TableRow key={mentor.id}>

                    <TableCell>
                      <div className="county-mentors__identity">

                        <div className="county-mentors__avatar">
                          {initials || '—'}
                        </div>

                        <div>
                          <strong>
                            {fullName || 'Unnamed mentor'}
                          </strong>

                          {record.totalCohorts === 0 && (
                            <Tag size="sm" type="blue">No cohort yet</Tag>
                          )}

                          <span>
                            {mentor.email || '—'}
                          </span>
                        </div>

                      </div>
                    </TableCell>

                    <TableCell>
                      {formatNumber(record.totalCohorts)}
                    </TableCell>

                    <TableCell>
                      {formatNumber(record.activeCohorts)}
                    </TableCell>

                    <TableCell>
                      {formatNumber(record.totalMentees)}
                    </TableCell>

                    <TableCell>
                      {formatNumber(record.totalAssessmentAttempts)}
                    </TableCell>

                    <TableCell>
                      <div className="county-mentors__row-actions">
                        <Button
                          kind="ghost"
                          size="sm"
                          hasIconOnly
                          renderIcon={View}
                          iconDescription="View mentor"
                          onClick={() =>
                            setSelectedMentorId(mentor.id)
                          }
                        />
                      </div>
                    </TableCell>

                  </TableRow>
                )
              })}

              {/* LOADING */}

              {loading && (
                <TableRow>
                  <TableCell colSpan={6}>
                    <div className="county-mentors__empty">
                      Loading county mentors...
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {/* EMPTY STATE */}

              {!loading &&
                !loadError &&
                countyAssignmentId &&
                filteredMentors.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <div className="county-mentors__empty">
                        <UserMultiple size={28} />

                        <strong>No mentors found</strong>

                        <span>
                          {mentors.length === 0
                            ? 'Mentors appear here when they accept your invitation or have a cohort in your county.'
                            : 'Try changing your search or filters.'}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

            </TableBody>
          </Table>
        </div>

      </section>

      {/* SELECTED MENTOR PROFILE */}

      {selectedMentor && (
        <section className="county-mentor-details">

          <div className="county-mentor-details__header">
            <div>
              <p>MENTOR PROFILE</p>

              <h2>
                {selectedMentor.mentor.firstName}{' '}
                {selectedMentor.mentor.lastName}
              </h2>

              <span>{selectedMentor.mentor.id}</span>
            </div>

            <div className="county-mentor-details__actions">
              {!selectedMentor.mentor.isDeactivated && (
                <DeactivateMentor
                  key={selectedMentor.mentor.id}
                  mentorId={selectedMentor.mentor.id}
                  mentorName={`${selectedMentor.mentor.firstName} ${selectedMentor.mentor.lastName}`}
                  assignmentId={countyAssignmentId}
                  onDeactivated={() => setReloadKey((key) => key + 1)}
                />
              )}

              <Button
                kind="ghost"
                size="sm"
                onClick={closeDetails}
              >
                Close details
              </Button>
            </div>
          </div>

          <div className="county-mentor-details__grid">

            <article>
              <span>Email address</span>
              <strong>
                {selectedMentor.mentor.email || '—'}
              </strong>
            </article>

            <article>
              <span>County</span>
              <strong>{countyName || '—'}</strong>
            </article>

            <article>
              <span>Total cohorts</span>
              <strong>
                {formatNumber(selectedMentor.totalCohorts)}
              </strong>
            </article>

            <article>
              <span>Active cohorts</span>
              <strong>
                {formatNumber(selectedMentor.activeCohorts)}
              </strong>
            </article>

            <article>
              <span>Completed cohorts</span>
              <strong>
                {formatNumber(selectedMentor.completedCohorts)}
              </strong>
            </article>

            <article>
              <span>Mentee assignments</span>
              <strong>
                {formatNumber(selectedMentor.totalMentees)}
              </strong>
            </article>

            <article>
              <span>Active mentee assignments</span>
              <strong>
                {formatNumber(selectedMentor.activeMentees)}
              </strong>
            </article>

            <article>
              <span>Completed mentee assignments</span>
              <strong>
                {formatNumber(selectedMentor.completedMentees)}
              </strong>
            </article>

            <article>
              <span>Assessment attempts</span>
              <strong>
                {formatNumber(selectedMentor.totalAssessmentAttempts)}
              </strong>
            </article>

            <article>
              <span>Passed attempts</span>
              <strong>
                {formatNumber(selectedMentor.passedAttempts)}
              </strong>
            </article>

            <article>
              <span>Failed attempts</span>
              <strong>
                {formatNumber(selectedMentor.failedAttempts)}
              </strong>
            </article>

          </div>

        </section>
      )}

      {/* BACKEND ACCOUNT CREATION */}

      <CreateMentorMenteeModal
        open={isCreateOpen}
        roleCode="MENTOR"
        onClose={() => {
          setIsCreateOpen(false)
          // Also after a failed email: the account exists by then, so it shows as pending.
          setInvitationsKey((current) => current + 1)
        }}
        onCreated={() => {
          setIsCreateOpen(false)
          refreshMentors()
        }}
      />

    </div>
  )
}

export default MentorsPage
