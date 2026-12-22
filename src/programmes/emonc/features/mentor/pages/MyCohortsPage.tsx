
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import CohortSummary from '../components/cohorts/CohortSummary'
import CohortFilters from '../components/cohorts/CohortFilters'
import CohortTable from '../components/cohorts/CohortTable'
import CohortMentees from '../components/cohorts/CohortMentees'
import CohortManage from '../components/cohorts/CohortManage'

import {
  createCohort,
  findMentorAssignmentId,
  findMentorFacilityId,
  getMyCohorts,
} from '../services/mentor-cohort.service'

import type { MentorCohort } from '../types/mentor.types.ts'

import '../styles/mentor-cohorts.scss'

interface MyCohortsPageProps {
  title: string
}

function errorText(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong'
}

function getLocalDateKey(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function MyCohortsPage({ title }: MyCohortsPageProps) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null

  const assignmentId = findMentorAssignmentId(user)
  const facilityId = findMentorFacilityId(user)
  const today = getLocalDateKey()

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All')
  const [cohorts, setCohorts] = useState<MentorCohort[]>([])
  const [selectedId, setSelectedId] = useState<MentorCohort['id'] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Create cohort form state.
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [cohortName, setCohortName] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [createError, setCreateError] = useState('')
  const [createMessage, setCreateMessage] = useState('')

  // Load cohorts belonging to the authenticated Mentor assignment.
  const loadCohorts = useCallback(() => {
    if (!assignmentId) {
      return Promise.resolve()
    }

    return getMyCohorts(assignmentId)
      .then((data) => {
        setCohorts(data)
        setError('')
      })
      .catch((err: unknown) => {
        setCohorts([])
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load cohorts',
        )
      })
      .finally(() => {
        setLoading(false)
      })
  }, [assignmentId])

  useEffect(() => {
    if (!assignmentId) {
      return
    }

    void loadCohorts()
  }, [assignmentId, loadCohorts])

  const selectedCohort = assignmentId
    ? cohorts.find((cohort) => cohort.id === selectedId) ?? null
    : null

  // Search and filter cohorts.
  const filteredCohorts = useMemo(() => {
    return cohorts.filter((cohort) => {
      const matchesSearch =
        cohort.name.toLowerCase().includes(search.toLowerCase()) ||
        (cohort.facility ?? '').toLowerCase().includes(search.toLowerCase())

      const matchesStatus =
        status === 'All' || cohort.status === status

      return matchesSearch && matchesStatus
    })
  }, [cohorts, search, status])

  function formatDate(date: string | null) {
    if (!date) return 'Unavailable'

    const dateKey = date.slice(0, 10)

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return 'Unavailable'
    }

    const parts = dateKey.split('-').map(Number)

    if (
      parts[0] < 1 ||
      parts[1] < 1 ||
      parts[1] > 12 ||
      parts[2] < 1 ||
      parts[2] > 31
    ) {
      return 'Unavailable'
    }

    const parsed = new Date(parts[0], parts[1] - 1, parts[2])

    if (
      parsed.getFullYear() !== parts[0] ||
      parsed.getMonth() !== parts[1] - 1 ||
      parsed.getDate() !== parts[2]
    ) {
      return 'Unavailable'
    }

    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed)
  }

  function resetCreateForm() {
    setCohortName('')
    setDescription('')
    setStartDate('')
    setEndDate('')
    setCreateError('')
  }

  function closeCreateForm() {
    if (saving) return

    setShowCreateForm(false)
    resetCreateForm()
  }

  function toggleCreateForm() {
    if (showCreateForm) {
      closeCreateForm()
      return
    }

    setCreateError('')
    setCreateMessage('')
    setShowCreateForm(true)
  }

  // Submit a new cohort using the authenticated Mentor assignment.
  async function handleCreateCohort(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!user) {
      setCreateError('Your session is unavailable. Please sign in again.')
      return
    }

    if (!assignmentId) {
      setCreateError(
        'No active EmONC Mentor facility assignment was found for your account.',
      )
      return
    }

    if (!facilityId) {
      setCreateError(
        'No EmONC Mentor facility was found for your account.',
      )
      return
    }

    if (startDate < today) {
      setCreateError('The cohort start date cannot be in the past.')
      return
    }

    if (endDate < today) {
      setCreateError('The expected end date cannot be in the past.')
      return
    }

    if (endDate < startDate) {
      setCreateError(
        'The expected end date cannot be earlier than the start date.',
      )
      return
    }

    setSaving(true)
    setCreateError('')
    setCreateMessage('')

    try {
      await createCohort(
        {
          name: cohortName.trim(),
          description: description.trim(),
          facilityId,
          mentorId: user.id,
          startDate,
          endDate,
        },
        assignmentId,
      )

      setCreateMessage('Cohort created successfully.')
      resetCreateForm()
      setShowCreateForm(false)

      // Refresh the directory after successful creation.
      await loadCohorts()
    } catch (err) {
      setCreateError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mentor-cohorts">
      <header className="mentor-cohorts__header">
        <div className="mentor-cohorts__header-content">
          <span className="mentor-cohorts__eyebrow">
            MENTOR WORKSPACE
          </span>

          <h1>{title}</h1>

          <p>
            View and manage the cohorts assigned to you,
            monitor training progress and follow up on mentees.
          </p>
        </div>

        <button
          type="button"
          className="mentor-cohorts__create-button"
          onClick={toggleCreateForm}
          aria-expanded={showCreateForm}
          disabled={!assignmentId || !facilityId}
        >
          <span aria-hidden="true">
            {showCreateForm ? '−' : '+'}
          </span>
          {showCreateForm ? 'Close form' : 'Create cohort'}
        </button>
      </header>

      {loading && assignmentId && <p>Loading cohorts...</p>}

      {(!assignmentId || error) && (
        <p role="alert">
          {error ||
            'Your account has no active EmONC Mentor facility assignment.'}
        </p>
      )}

      <CohortSummary cohorts={cohorts} />

      <section className="mentor-cohorts__directory">
        <div className="mentor-cohorts__directory-header">
          <div>
            <h2>Cohort directory</h2>

            <p>
              Your assigned mentorship cohorts and their current status.
            </p>
          </div>

          <span className="mentor-cohorts__result-count">
            {filteredCohorts.length} cohorts
          </span>
        </div>

        {createMessage && (
          <p
            className="mentor-cohorts__feedback mentor-cohorts__feedback--success"
            role="status"
          >
            {createMessage}
          </p>
        )}

        {showCreateForm && (
          <form
            className="mentor-cohorts__create-form"
            onSubmit={handleCreateCohort}
          >
            <div className="mentor-cohorts__form-heading">
              <div>
                <h3>Create a cohort</h3>

                <p>
                  Set up a new mentorship cohort for your assigned facility.
                </p>
              </div>

              <button
                type="button"
                className="mentor-cohorts__cancel-button"
                onClick={closeCreateForm}
                disabled={saving}
              >
                Cancel
              </button>
            </div>

            {createError && (
              <p
                className="mentor-cohorts__feedback mentor-cohorts__feedback--error"
                role="alert"
              >
                {createError}
              </p>
            )}

            <div className="mentor-cohorts__form-grid">
              <label className="mentor-cohorts__field mentor-cohorts__field--full">
                Cohort name

                <input
                  type="text"
                  value={cohortName}
                  onChange={(event) => setCohortName(event.target.value)}
                  placeholder="Enter cohort name"
                  maxLength={150}
                  required
                />
              </label>

              <label className="mentor-cohorts__field mentor-cohorts__field--full">
                Description

                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Describe the purpose of this cohort (optional)"
                  maxLength={2000}
                  rows={3}
                />
              </label>

              <label className="mentor-cohorts__field">
                Start date

                <input
                  type="date"
                  value={startDate}
                  min={today}
                  onChange={(event) => setStartDate(event.target.value)}
                  required
                />
              </label>

              <label className="mentor-cohorts__field">
                Expected end date

                <input
                  type="date"
                  value={endDate}
                  min={startDate && startDate > today ? startDate : today}
                  onChange={(event) => setEndDate(event.target.value)}
                  required
                />
              </label>
            </div>

            <div className="mentor-cohorts__form-footer">
              <button
                type="button"
                className="mentor-cohorts__cancel-button"
                onClick={closeCreateForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="mentor-cohorts__submit-button"
                disabled={saving || !assignmentId || !facilityId}
              >
                {saving ? 'Creating...' : 'Create cohort'}
              </button>
            </div>
          </form>
        )}

        <CohortFilters
          search={search}
          status={status}
          onSearchChange={setSearch}
          onStatusChange={setStatus}
        />

        <CohortTable
          cohorts={filteredCohorts}
          onViewCohort={(cohort) => setSelectedId(cohort.id)}
        />
      </section>

      {selectedCohort && (
        <section
          className="mentor-cohort-details"
          aria-labelledby="cohort-details-heading"
        >
          <div className="mentor-cohort-details__header">
            <div>
              <span className="mentor-cohorts__eyebrow">
                COHORT DETAILS
              </span>

              <h2 id="cohort-details-heading">
                {selectedCohort.name}
              </h2>

              <p>{selectedCohort.facility ?? 'Facility unavailable'}</p>
            </div>

            <button
              type="button"
              className="mentor-cohort-details__close"
              onClick={() => setSelectedId(null)}
            >
              Close details
            </button>
          </div>

          <p className="mentor-cohort-details__description">
            {selectedCohort.description || 'Description unavailable'}
          </p>

          <div className="mentor-cohort-details__grid">
            <div>
              <span>Active cohort memberships</span>
              <strong>
                {selectedCohort.menteesCount ?? 'Unavailable'}
              </strong>
            </div>
          </div>

          <div className="mentor-cohort-details__dates">
            <div>
              <span>Start date</span>
              <strong>{formatDate(selectedCohort.startDate)}</strong>
            </div>

            <div>
              <span>Expected end date</span>
              <strong>{formatDate(selectedCohort.endDate)}</strong>
            </div>
          </div>

          <CohortManage
            key={`manage-${selectedCohort.id}`}
            cohortId={String(selectedCohort.id)}
            cohortStatus={selectedCohort.status}
            assignmentId={findMentorAssignmentId(user)}
            onChanged={() => void loadCohorts()}
          />

          <CohortMentees
            key={selectedCohort.id}
            cohortId={String(selectedCohort.id)}
            canAdd={['draft', 'active'].includes(
              selectedCohort.status.toLowerCase(),
            )}
            onAdded={() => void loadCohorts()}
          />
        </section>
      )}
    </div>
  )
}

export default MyCohortsPage
