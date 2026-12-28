import { useEffect, useMemo, useState } from 'react'

import {
  Button,
  InlineNotification,
  Search,
  Select,
  SelectItem,
  Tag,
} from '@carbon/react'

import {
  Add,
  ArrowLeft,
} from '@carbon/icons-react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import CreateMentorMenteeModal from '../components/accounts/CreateMentorMenteeModal'
import PendingInvitations from '../components/accounts/PendingInvitations'
import TransferRequests from '../../../components/workflow/TransferRequests'
import MenteeHistory from '../../../components/workflow/MenteeHistory'

import {
  findCountyAssignmentId,
} from '../services/mentor-account.api.ts'

import {
  countyMenteesApi,
} from '../services/county-mentees.api.ts'

import type {
  CountyMenteeRecord,
} from '../services/county-mentees.api.ts'

import '../styles/county-mentor-mentees.scss'

interface MenteesPageProps {
  title: string
}

function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not recorded'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function formatStatus(value: string | null | undefined): string {
  if (!value) return 'Not recorded'

  return value
    .toLowerCase()
    .split(/[_\s-]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function getStatusTag(status: string): 'green' | 'red' | 'blue' | 'gray' {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
    case 'COMPLETED':
    case 'PASSED':
      return 'green'

    case 'FAILED':
    case 'REMOVED':
      return 'red'

    case 'IN_PROGRESS':
    case 'IN PROGRESS':
    case 'PAUSED':
    case 'SUBMITTED':
      return 'blue'

    default:
      return 'gray'
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'Unable to load the county mentee report. Please try again.'
}

function MenteesPage({ title }: MenteesPageProps) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const countyAssignmentId = findCountyAssignmentId(user)

  const [mentees, setMentees] = useState<CountyMenteeRecord[]>([])
  const [countyName, setCountyName] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [reloadKey, setReloadKey] = useState(0)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [invitationsKey, setInvitationsKey] = useState(0)
  const [showHistory, setShowHistory] = useState(false)

  const [search, setSearch] = useState('')
  const [facility, setFacility] = useState('All')
  const [cohort, setCohort] = useState('All')
  const [membershipStatus, setMembershipStatus] = useState('All')
  const [accountStatus, setAccountStatus] = useState('All')

  const [selectedMembershipId, setSelectedMembershipId] =
    useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadMentees() {
      if (!countyAssignmentId) {
        setMentees([])
        setCountyName('')
        setLoadError(
          'Your signed-in account does not have an active EmONC County Mentor assignment.',
        )
        setLoading(false)
        return
      }

      setLoading(true)
      setLoadError('')

      try {
        const report = await countyMenteesApi.getMentees(
          countyAssignmentId,
        )

        if (cancelled) return

        setMentees(report.mentees)
        setCountyName(report.county.name)
      } catch (error) {
        if (cancelled) return

        setMentees([])
        setCountyName('')
        setLoadError(getErrorMessage(error))
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadMentees()

    return () => {
      cancelled = true
    }
  }, [countyAssignmentId, reloadKey])

  const facilities = useMemo(
    () =>
      [...new Set(
        mentees
          .map((mentee) => mentee.facility?.name)
          .filter((name): name is string => Boolean(name)),
      )].sort(),
    [mentees],
  )

  const cohorts = useMemo(
    () =>
      [...new Set(
        mentees.map((mentee) => mentee.cohort.name),
      )].sort(),
    [mentees],
  )

  const filteredMentees = useMemo(() => {
    const searchTerm = search.toLowerCase().trim()

    return mentees.filter((mentee) => {
      const matchesSearch =
        mentee.fullName.toLowerCase().includes(searchTerm) ||
        mentee.email.toLowerCase().includes(searchTerm) ||
        (mentee.facility?.name ?? '')
          .toLowerCase()
          .includes(searchTerm) ||
        mentee.cohort.name.toLowerCase().includes(searchTerm)

      const matchesFacility =
        facility === 'All' ||
        mentee.facility?.name === facility

      const matchesCohort =
        cohort === 'All' ||
        mentee.cohort.name === cohort

      const matchesMembership =
        membershipStatus === 'All' ||
        formatStatus(mentee.membership.status) === membershipStatus

      const matchesAccount =
        accountStatus === 'All' ||
        formatStatus(mentee.accountStatus) === accountStatus

      return (
        matchesSearch &&
        matchesFacility &&
        matchesCohort &&
        matchesMembership &&
        matchesAccount
      )
    })
  }, [
    mentees,
    search,
    facility,
    cohort,
    membershipStatus,
    accountStatus,
  ])

  const selectedMentee = mentees.find(
    (mentee) => mentee.membership.id === selectedMembershipId,
  ) ?? null

  const activeMemberships = mentees.filter(
    (mentee) => mentee.membership.status.toUpperCase() === 'ACTIVE',
  ).length

  const completedMemberships = mentees.filter(
    (mentee) => mentee.membership.status.toUpperCase() === 'COMPLETED',
  ).length

  const averageProgress = mentees.length > 0
    ? mentees.reduce(
        (total, mentee) =>
          total + mentee.summary.averageProgressPercentage,
        0,
      ) / mentees.length
    : 0

  function handleViewMentee(mentee: CountyMenteeRecord) {
    setSelectedMembershipId(mentee.membership.id)
  }

  function handleBackToDirectory() {
    setSelectedMembershipId(null)
  }

  function handleCreated() {
    setIsCreateOpen(false)
    setSelectedMembershipId(null)
    setReloadKey((current) => current + 1)
  }

  return (
    <div className="county-mentees">
      {!selectedMentee ? (
        <>
          <header className="county-mentees__header">
            <div>
              <p className="county-mentees__eyebrow">
                COUNTY MENTOR WORKSPACE
              </p>

              <h1>{title}</h1>

              <p>
                Monitor mentee participation, module progress and
                assessment activity across county cohorts.
                {countyName ? ` ${countyName} County.` : ''}
              </p>
            </div>

            <Button
              renderIcon={Add}
              onClick={() => setIsCreateOpen(true)}
            >
              Add mentee
            </Button>
          </header>

          <PendingInvitations
            roleCode="MENTEE"
            reloadKey={invitationsKey}
          />

          <TransferRequests assignmentId={countyAssignmentId} />

          {loadError && (
            <InlineNotification
              kind="error"
              lowContrast
              title="Unable to load mentees"
              subtitle={loadError}
              hideCloseButton
            />
          )}

          <section className="county-mentees-summary">
            <article className="county-mentees-summary__card">
              <span>Mentee cohort records</span>
              <strong>{loading ? '—' : mentees.length}</strong>
              <p>Membership records returned by the county report</p>
            </article>

            <article className="county-mentees-summary__card">
              <span>Active memberships</span>
              <strong>{loading ? '—' : activeMemberships}</strong>
              <p>Currently active cohort memberships</p>
            </article>

            <article className="county-mentees-summary__card">
              <span>Completed memberships</span>
              <strong>{loading ? '—' : completedMemberships}</strong>
              <p>Memberships marked completed</p>
            </article>

            <article className="county-mentees-summary__card">
              <span>Average module progress</span>
              <strong>
                {loading ? '—' : `${averageProgress.toFixed(1)}%`}
              </strong>
              <p>Average across returned membership records</p>
            </article>
          </section>

          <section className="county-mentees__directory">
            <div className="county-mentees__section-header">
              <div>
                <h2>Mentee directory</h2>
                <p>
                  Mentees represented in the county's cohort reports.
                  A person may appear in more than one cohort.
                </p>
              </div>

              <span className="county-mentees__count">
                {loading ? 'Loading…' : `${filteredMentees.length} records`}
              </span>
            </div>

            <div className="county-mentees-filters">
              <div className="county-mentees-filters__search">
                <Search
                  id="county-mentee-search"
                  labelText="Search mentees"
                  placeholder="Search name, email, facility or cohort"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              <div>
                <Select
                  id="county-mentee-facility"
                  labelText="Facility"
                  value={facility}
                  onChange={(event) => setFacility(event.target.value)}
                >
                  <SelectItem value="All" text="All facilities" />
                  {facilities.map((item) => (
                    <SelectItem key={item} value={item} text={item} />
                  ))}
                </Select>
              </div>

              <div>
                <Select
                  id="county-mentee-cohort"
                  labelText="Cohort"
                  value={cohort}
                  onChange={(event) => setCohort(event.target.value)}
                >
                  <SelectItem value="All" text="All cohorts" />
                  {cohorts.map((item) => (
                    <SelectItem key={item} value={item} text={item} />
                  ))}
                </Select>
              </div>

              <div>
                <Select
                  id="county-mentee-membership-status"
                  labelText="Membership status"
                  value={membershipStatus}
                  onChange={(event) => setMembershipStatus(event.target.value)}
                >
                  <SelectItem value="All" text="All memberships" />
                  <SelectItem value="Active" text="Active" />
                  <SelectItem value="Completed" text="Completed" />
                  <SelectItem value="Paused" text="Paused" />
                  <SelectItem value="Removed" text="Removed" />
                </Select>
              </div>

              <div>
                <Select
                  id="county-mentee-account-status"
                  labelText="Account status"
                  value={accountStatus}
                  onChange={(event) => setAccountStatus(event.target.value)}
                >
                  <SelectItem value="All" text="All accounts" />
                  <SelectItem value="Active" text="Active" />
                  <SelectItem value="Inactive" text="Inactive" />
                </Select>
              </div>
            </div>

            <div className="county-mentees-table-wrapper">
              {loading ? (
                <div className="county-mentees__empty">
                  <h3>Loading mentees</h3>
                  <p>Retrieving the county report from the backend.</p>
                </div>
              ) : loadError ? (
                <div className="county-mentees__empty">
                  <h3>Mentee data unavailable</h3>
                  <p>
                    The report could not be loaded. Resolve the error above
                    and try again.
                  </p>
                  <Button
                    kind="secondary"
                    size="sm"
                    onClick={() => setReloadKey((current) => current + 1)}
                  >
                    Retry
                  </Button>
                </div>
              ) : filteredMentees.length > 0 ? (
                <table className="county-mentees-table">
                  <thead>
                    <tr>
                      <th>Mentee</th>
                      <th>Facility</th>
                      <th>Cohort</th>
                      <th>Membership</th>
                      <th>Account</th>
                      <th>Module progress</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredMentees.map((mentee) => (
                      <tr key={mentee.membership.id}>
                        <td>
                          <div className="county-mentees-table__person">
                            <strong>{mentee.fullName}</strong>
                            <span>{mentee.email}</span>
                          </div>
                        </td>

                        <td>{mentee.facility?.name ?? 'Not recorded'}</td>
                        <td>{mentee.cohort.name}</td>

                        <td>
                          <Tag type={getStatusTag(mentee.membership.status)}>
                            {formatStatus(mentee.membership.status)}
                          </Tag>
                        </td>

                        <td>
                          <Tag type={getStatusTag(mentee.accountStatus)}>
                            {formatStatus(mentee.accountStatus)}
                          </Tag>
                        </td>

                        <td>
                          {mentee.summary.averageProgressPercentage.toFixed(1)}%
                        </td>

                        <td>
                          <Button
                            kind="ghost"
                            size="sm"
                            onClick={() => handleViewMentee(mentee)}
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="county-mentees__empty">
                  <h3>
                    {mentees.length === 0
                      ? 'No mentee records returned'
                      : 'No mentees found'}
                  </h3>
                  <p>
                    {mentees.length === 0
                      ? 'There are no mentee cohort records in the county report.'
                      : 'Try changing your search or filter selections.'}
                  </p>
                </div>
              )}
            </div>
          </section>
        </>
      ) : (
        <section className="county-mentee-details">
          <div className="county-mentee-details__header">
            <div>
              <Button
                kind="ghost"
                size="sm"
                renderIcon={ArrowLeft}
                onClick={handleBackToDirectory}
              >
                Back to mentees
              </Button>

              <h1>{selectedMentee.fullName}</h1>
              <p>{selectedMentee.email}</p>
              <Button
                kind="tertiary"
                size="sm"
                onClick={() => setShowHistory(true)}
              >
                Cohort history
              </Button>
            </div>

            <div className="county-mentee-details__tags">
              <Tag type={getStatusTag(selectedMentee.membership.status)}>
                {formatStatus(selectedMentee.membership.status)}
              </Tag>
              <Tag type={getStatusTag(selectedMentee.accountStatus)}>
                {formatStatus(selectedMentee.accountStatus)}
              </Tag>
            </div>
          </div>

          <div className="county-mentee-details__section">
            <h2>Mentee information</h2>

            <div className="county-mentee-details__grid">
              <article>
                <span>First name</span>
                <strong>{selectedMentee.firstName}</strong>
              </article>

              <article>
                <span>Last name</span>
                <strong>{selectedMentee.lastName}</strong>
              </article>

              <article>
                <span>Email</span>
                <strong>{selectedMentee.email}</strong>
              </article>

              <article>
                <span>Phone number</span>
                <strong>{selectedMentee.phoneNumber ?? 'Not provided'}</strong>
              </article>

              <article>
                <span>Facility</span>
                <strong>{selectedMentee.facility?.name ?? 'Not recorded'}</strong>
              </article>

              <article>
                <span>Cohort</span>
                <strong>{selectedMentee.cohort.name}</strong>
              </article>

              <article>
                <span>Account status</span>
                <strong>{formatStatus(selectedMentee.accountStatus)}</strong>
              </article>

              <article>
                <span>Membership status</span>
                <strong>{formatStatus(selectedMentee.membership.status)}</strong>
              </article>

              <article>
                <span>Assigned to cohort</span>
                <strong>{formatDate(selectedMentee.membership.assignedAt)}</strong>
              </article>

              <article>
                <span>Membership completed</span>
                <strong>{formatDate(selectedMentee.membership.completedAt)}</strong>
              </article>
            </div>
          </div>

          <div className="county-mentee-details__section">
            <h2>Learning progress</h2>

            <div className="county-mentee-details__assessment-summary">
              <article>
                <span>Total modules</span>
                <strong>{selectedMentee.summary.totalModules}</strong>
              </article>

              <article>
                <span>Completed modules</span>
                <strong>{selectedMentee.summary.completedModules}</strong>
              </article>

              <article>
                <span>In progress</span>
                <strong>{selectedMentee.summary.inProgressModules}</strong>
              </article>

              <article>
                <span>Average progress</span>
                <strong>
                  {selectedMentee.summary.averageProgressPercentage.toFixed(1)}%
                </strong>
              </article>
            </div>
          </div>

          <div className="county-mentee-details__section">
            <div className="county-mentee-details__section-heading">
              <div>
                <h2>Assessment overview</h2>
                <p>Recorded assessment attempts for this cohort membership.</p>
              </div>
            </div>

            <div className="county-mentee-details__assessment-summary">
              <article>
                <span>Total attempts</span>
                <strong>{selectedMentee.summary.totalAssessmentAttempts}</strong>
              </article>

              <article>
                <span>Passed attempts</span>
                <strong>{selectedMentee.summary.passedAttempts}</strong>
              </article>

              <article>
                <span>Failed attempts</span>
                <strong>{selectedMentee.summary.failedAttempts}</strong>
              </article>
            </div>
          </div>

          <div className="county-mentee-details__section">
            <div className="county-mentee-details__section-heading">
              <div>
                <h2>Training modules</h2>
                <p>Module progress and assessment attempts.</p>
              </div>

              <span>{selectedMentee.modules.length} modules</span>
            </div>

            {selectedMentee.modules.length > 0 ? (
              <div className="county-mentees-table-wrapper">
                <table className="county-mentees-table">
                  <thead>
                    <tr>
                      <th>Module</th>
                      <th>Progress</th>
                      <th>Status</th>
                      <th>Assessments</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedMentee.modules.map((module) => (
                      <tr key={module.progressId}>
                        <td>{module.module?.title ?? 'Module unavailable'}</td>
                        <td>{module.progressPercentage.toFixed(1)}%</td>
                        <td>
                          <Tag type={getStatusTag(module.status)}>
                            {formatStatus(module.status)}
                          </Tag>
                        </td>
                        <td>{module.assessments.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="county-mentees__empty">
                <h3>No module records</h3>
                <p>No module progress has been returned for this membership.</p>
              </div>
            )}
          </div>

          <div className="county-mentee-details__section">
            <div className="county-mentee-details__section-heading">
              <div>
                <h2>Assessment history</h2>
                <p>Recorded attempts across assigned modules.</p>
              </div>

              <span>
                {selectedMentee.modules.reduce(
                  (total, module) => total + module.assessments.length,
                  0,
                )} records
              </span>
            </div>

            {selectedMentee.modules.some(
              (module) => module.assessments.length > 0,
            ) ? (
              <div className="county-mentees-table-wrapper">
                <table className="county-mentees-table">
                  <thead>
                    <tr>
                      <th>Module</th>
                      <th>Assessment</th>
                      <th>Type</th>
                      <th>Attempt</th>
                      <th>Score</th>
                      <th>Pass mark</th>
                      <th>Status</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedMentee.modules.flatMap((module) =>
                      module.assessments.map((assessment) => (
                        <tr key={assessment.id}>
                          <td>{module.module?.title ?? 'Module unavailable'}</td>
                          <td>{assessment.title}</td>
                          <td>{formatStatus(assessment.type)}</td>
                          <td>{assessment.attemptNumber}</td>
                          <td>{assessment.score ?? 'Not recorded'}</td>
                          <td>{assessment.passMark ?? 'Not recorded'}</td>
                          <td>
                            <Tag type={getStatusTag(assessment.status)}>
                              {formatStatus(assessment.status)}
                            </Tag>
                          </td>
                          <td>{formatDate(assessment.submittedAt)}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="county-mentees__empty">
                <h3>No assessment attempts</h3>
                <p>No assessment attempts have been returned for this membership.</p>
              </div>
            )}
          </div>
        </section>
      )}

      {selectedMentee && showHistory && (
        <MenteeHistory
          menteeId={selectedMentee.id}
          menteeName={selectedMentee.fullName}
          onClose={() => setShowHistory(false)}
        />
      )}

      <CreateMentorMenteeModal
        open={isCreateOpen}
        roleCode="MENTEE"
        onClose={() => {
          setIsCreateOpen(false)
          // Also after a failed email: the account exists by then, so it shows as pending.
          setInvitationsKey((current) => current + 1)
        }}
        onCreated={handleCreated}
      />
    </div>
  )
}

export default MenteesPage
