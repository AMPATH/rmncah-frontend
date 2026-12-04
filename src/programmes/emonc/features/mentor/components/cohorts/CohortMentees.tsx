
import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '../../../../../../app/auth/hooks/useAuth'
import {
  addMenteeToCohort,
  findMentorAssignmentId,
  getCohortMentees,
  getEligibleMentees,
  type CohortMember,
  type Mentee,
} from '../../services/mentor-cohort.service'

interface CohortMenteesProps {
  cohortId: string
  canAdd: boolean
  onAdded: () => void
}

function errorText(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong'
}

function CohortMentees({
  cohortId,
  canAdd,
  onAdded,
}: CohortMenteesProps) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null

  const [members, setMembers] = useState<CohortMember[]>([])
  const [eligible, setEligible] = useState<Mentee[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // Load the selected cohort's members and eligible mentees.
  useEffect(() => {
    let cancelled = false

    Promise.all([
      getCohortMentees(cohortId),
      getEligibleMentees(),
    ])
      .then(([memberList, eligibleList]) => {
        if (cancelled) return

        setMembers(memberList)
        setEligible(eligibleList)
        setError('')
      })
      .catch((err: unknown) => {
        if (cancelled) return

        setError(errorText(err))
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [cohortId])

  // Refresh the lists after a successful assignment.
  const load = useCallback(async () => {
    try {
      const [memberList, eligibleList] = await Promise.all([
        getCohortMentees(cohortId),
        getEligibleMentees(),
      ])

      setMembers(memberList)
      setEligible(eligibleList)
      setError('')
    } catch (err) {
      setError(errorText(err))
    }
  }, [cohortId])

  // Identify mentees already assigned to this cohort.
  const assignedIds = new Set(
    members.map((member) => member.menteeId),
  )

  // Exclude mentees already assigned to this cohort.
  const available = eligible.filter(
    (mentee) => !assignedIds.has(mentee.id),
  )

  // Add one mentee to the currently selected cohort.
  const handleAdd = async (menteeId: string) => {
    if (!canAdd || savingId !== null) return

    if (assignedIds.has(menteeId)) {
      setError('This mentee is already assigned to this cohort.')
      return
    }

    const assignmentId = findMentorAssignmentId(user)

    if (!assignmentId) {
      setError('Your account has no active mentor assignment.')
      return
    }

    setSavingId(menteeId)
    setError('')
    setMessage('')

    try {
      await addMenteeToCohort(
        cohortId,
        menteeId,
        assignmentId,
      )

      setMessage('Mentee successfully added to this cohort.')

      await load()
      onAdded()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSavingId(null)
    }
  }

  if (loading) {
    return (
      <div className="cohort-mentees__loading">
        Loading cohort mentees...
      </div>
    )
  }

  return (
    <section
      className="cohort-mentees"
      aria-labelledby="cohort-mentees-heading"
    >
      {/* Heading */}
      <div className="cohort-mentees__heading">
        <div>
          <span className="cohort-mentees__eyebrow">
            COHORT MEMBERSHIP
          </span>

          <h3 id="cohort-mentees-heading">
            Mentee management
          </h3>

          <p>
            Manage the mentees assigned to this mentorship cohort.
          </p>
        </div>

        <span className="cohort-mentees__count">
          {members.length} assigned
        </span>
      </div>

      {/* Feedback */}
      {error && (
        <p
          className="cohort-mentees__feedback cohort-mentees__feedback--error"
          role="alert"
        >
          {error}
        </p>
      )}

      {message && (
        <p
          className="cohort-mentees__feedback cohort-mentees__feedback--success"
          role="status"
        >
          {message}
        </p>
      )}

      {/* Assigned mentees */}
      <section className="cohort-mentees__section">
        <div className="cohort-mentees__section-heading">
          <div>
            <h4>Assigned mentees</h4>

            <p>
              People currently enrolled in this cohort.
            </p>
          </div>

          <span>{members.length}</span>
        </div>

        {members.length === 0 ? (
          <div className="cohort-mentees__empty">
            <strong>No mentees assigned yet</strong>

            <p>
              Eligible mentees can be added from the available
              mentees list.
            </p>
          </div>
        ) : (
          <ul className="cohort-mentees__list">
            {members.map(({ menteeId, mentee }) => (
              <li
                className="cohort-mentees__person"
                key={menteeId}
              >
                <div className="cohort-mentees__person-info">
                  <strong>
                    {mentee.firstName} {mentee.lastName}
                  </strong>

                  <span>{mentee.email}</span>
                </div>

                <span className="cohort-mentees__assigned-label">
                  Assigned
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Available mentees */}
      <section className="cohort-mentees__section">
        <div className="cohort-mentees__section-heading">
          <div>
            <h4>Available mentees</h4>

            <p>
              Eligible mentees who have not yet been added
              to this cohort.
            </p>
          </div>

          <span>{available.length}</span>
        </div>

        {!canAdd && (
          <p className="cohort-mentees__notice">
            Mentees cannot be added while this cohort is in
            its current status.
          </p>
        )}

        {available.length === 0 ? (
          <div className="cohort-mentees__empty">
            <strong>No available mentees</strong>

            <p>
              There are currently no eligible mentees available
              to add.
            </p>
          </div>
        ) : (
          <ul className="cohort-mentees__list">
            {available.map((mentee) => {
              const isSaving = savingId === mentee.id

              return (
                <li
                  className="cohort-mentees__person"
                  key={mentee.id}
                >
                  <div className="cohort-mentees__person-info">
                    <strong>
                      {mentee.firstName} {mentee.lastName}
                    </strong>

                    <span>{mentee.email}</span>
                  </div>

                  <button
                    type="button"
                    className="cohort-mentees__add-button"
                    disabled={!canAdd || savingId !== null}
                    onClick={() => void handleAdd(mentee.id)}
                  >
                    {isSaving ? 'Adding...' : '+ Add'}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </section>
  )
}

export default CohortMentees
