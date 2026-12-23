
import { useCallback, useEffect, useState } from 'react'
import { ComboBox } from '@carbon/react'

import { useAuth } from '../../../../../../app/auth/hooks/useAuth'

import {
  addMenteeToCohort,
  findMentorAssignmentId,
  getCohortMentees,
  getEligibleMentees,
  removeMenteeFromCohort,
  type CohortMember,
  type Mentee,
} from '../../services/mentor-cohort.service'
import {
  getCohortMemberStatuses,
  pauseMentee,
  resumeMentee,
  type CohortMemberStatus,
} from '../../services/mentor-cohort-manage.service.ts'
import MenteeHistory from '../../../../components/workflow/MenteeHistory'
import { getMenteeHistory } from '../../../../services/workflow.service.ts'
import { addableMentees } from '../../services/cohortAvailability.ts'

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

  const assignmentId = findMentorAssignmentId(user)

  const [members, setMembers] = useState<CohortMember[]>([])
  const [eligible, setEligible] = useState<Mentee[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [selectedMember, setSelectedMember] =
    useState<CohortMember | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [paused, setPaused] = useState<CohortMemberStatus[]>([])
  const [pausingId, setPausingId] = useState<string | null>(null)
  const [historyFor, setHistoryFor] = useState<{ id: string; name: string } | null>(null)
  const [chosenId, setChosenId] = useState('')

  // Paused members are not in the mentee list, so they come from the cohort.
  const loadPaused = useCallback(async () => {
    try {
      const statuses = await getCohortMemberStatuses(cohortId, findMentorAssignmentId(user))
      setPaused(statuses.filter((member) => member.status === 'PAUSED'))
    } catch {
      setPaused([])
    }
  }, [cohortId, user])

  useEffect(() => {
    let cancelled = false
    getCohortMemberStatuses(cohortId, findMentorAssignmentId(user))
      .then((statuses) => {
        if (!cancelled) setPaused(statuses.filter((member) => member.status === 'PAUSED'))
      })
      .catch(() => {
        if (!cancelled) setPaused([])
      })
    return () => {
      cancelled = true
    }
  }, [cohortId, user])

  async function handlePause(menteeId: string, name: string, action: 'pause' | 'resume') {
    if (pausingId || savingId || removingId) return
    setPausingId(menteeId)
    setError('')
    setMessage('')
    try {
      const assignmentId = findMentorAssignmentId(user)
      if (action === 'pause') await pauseMentee(cohortId, menteeId, assignmentId)
      else await resumeMentee(cohortId, menteeId, assignmentId)
      setMessage(action === 'pause' ? `${name} is paused in this cohort.` : `${name} is back in this cohort.`)
      await Promise.all([load(), loadPaused()])
      onAdded()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setPausingId(null)
    }
  }

  // Load the selected cohort's members and eligible mentees.
  useEffect(() => {
    let cancelled = false

    const run = async () => {
      await Promise.resolve()

      if (!assignmentId) {
        if (!cancelled) {
          setMembers([])
          setEligible([])
          setError(
            'Your account has no active EmONC Mentor assignment.',
          )
          setLoading(false)
        }
        return
      }

      if (!cancelled) {
        setLoading(true)
        setError('')
      }

      try {
        const [memberList, eligibleList] = await Promise.all([
          getCohortMentees(cohortId, assignmentId),
          getEligibleMentees(assignmentId).then((list) => addableMentees(list, getMenteeHistory)),
        ])

        if (cancelled) return

        setMembers(memberList)
        setEligible(eligibleList)
        setError('')
      } catch (err: unknown) {
        if (!cancelled) {
          setError(errorText(err))
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void run()

    return () => {
      cancelled = true
    }
  }, [cohortId, assignmentId])

  // Refresh both membership lists after a successful change.
  const load = useCallback(async () => {
    if (!assignmentId) {
      setError(
        'Your account has no active EmONC Mentor assignment.',
      )
      return
    }

    try {
      const [memberList, eligibleList] = await Promise.all([
        getCohortMentees(cohortId, assignmentId),
        getEligibleMentees(assignmentId).then((list) => addableMentees(list, getMenteeHistory)),
      ])

      setMembers(memberList)
      setEligible(eligibleList)
      setError('')
    } catch (err: unknown) {
      setError(errorText(err))
    }
  }, [cohortId, assignmentId])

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
    if (
      !canAdd ||
      savingId !== null ||
      removingId !== null
    ) {
      return
    }

    if (!assignmentId) {
      setError(
        'Your account has no active EmONC Mentor assignment.',
      )
      return
    }

    if (assignedIds.has(menteeId)) {
      setError('This mentee is already assigned to this cohort.')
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
      setChosenId('')

      await load()
      onAdded()
    } catch (err: unknown) {
      setError(errorText(err))
    } finally {
      setSavingId(null)
    }
  }

  // Remove the selected mentee after explicit confirmation.
  const handleRemove = async () => {
    if (
      !selectedMember ||
      removingId !== null ||
      savingId !== null
    ) {
      return
    }

    if (!assignmentId) {
      setError(
        'Your account has no active EmONC Mentor assignment.',
      )
      return
    }

    const member = selectedMember

    setRemovingId(member.menteeId)
    setError('')
    setMessage('')

    try {
      await removeMenteeFromCohort(
        cohortId,
        member.menteeId,
        assignmentId,
      )

      setSelectedMember(null)

      setMessage(
        `${member.mentee.firstName} ${member.mentee.lastName} was removed from this cohort.`,
      )

      await load()
      onAdded()
    } catch (err: unknown) {
      setError(errorText(err))
    } finally {
      setRemovingId(null)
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
            {members.map(({ menteeId, mentee }) => {
              const isRemoving = removingId === menteeId

              return (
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

                  <div className="cohort-mentees__person-actions">
                    <span className="cohort-mentees__assigned-label">
                      Assigned
                    </span>

                    <button
                      type="button"
                      className="cohort-mentees__remove-button"
                      onClick={() =>
                        setHistoryFor({
                          id: menteeId,
                          name: `${mentee.firstName} ${mentee.lastName}`,
                        })
                      }
                    >
                      History
                    </button>

                    <button
                      type="button"
                      className="cohort-mentees__remove-button"
                      disabled={
                        savingId !== null ||
                        removingId !== null ||
                        pausingId !== null
                      }
                      onClick={() =>
                        void handlePause(
                          menteeId,
                          `${mentee.firstName} ${mentee.lastName}`,
                          'pause',
                        )
                      }
                    >
                      {pausingId === menteeId ? 'Pausing...' : 'Pause'}
                    </button>

                    <button
                      type="button"
                      className="cohort-mentees__remove-button"
                      disabled={
                        savingId !== null ||
                        removingId !== null
                      }
                      onClick={() => {
                        setError('')
                        setMessage('')
                        setSelectedMember({ menteeId, mentee })
                      }}
                    >
                      {isRemoving ? 'Removing...' : 'Remove'}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Paused mentees */}
      {paused.length > 0 && (
        <section className="cohort-mentees__section">
          <div className="cohort-mentees__section-heading">
            <div>
              <h4>Paused mentees</h4>

              <p>
                Mentees taking a break from this cohort. Resume them to
                continue.
              </p>
            </div>

            <span>{paused.length}</span>
          </div>

          <ul className="cohort-mentees__list">
            {paused.map((member) => (
              <li
                className="cohort-mentees__person"
                key={member.menteeId}
              >
                <div className="cohort-mentees__person-info">
                  <strong>{member.name}</strong>
                  <span>{member.email}</span>
                </div>

                <div className="cohort-mentees__person-actions">
                  <span className="cohort-mentees__assigned-label">
                    Paused
                  </span>

                  <button
                    type="button"
                    className="cohort-mentees__remove-button"
                    disabled={pausingId !== null}
                    onClick={() =>
                      void handlePause(member.menteeId, member.name, 'resume')
                    }
                  >
                    {pausingId === member.menteeId ? 'Resuming...' : 'Resume'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Available mentees */}
      <section className="cohort-mentees__section cohort-mentees__section--picker">
        <div className="cohort-mentees__section-heading">
          <div>
            <h4>Available mentees</h4>

            <p>
              Mentees who are not in another active or
              paused cohort, so they can join this one.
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
              Every active mentee is already in an active or
              paused cohort.
            </p>
          </div>
        ) : (
          <div className="cohort-mentees__picker">
            <ComboBox<Mentee>
              id={`add-mentee-${cohortId}`}
              titleText="Choose a mentee"
              placeholder="Type a name or choose from the list"
              items={available}
              itemToString={(mentee) => (mentee ? `${mentee.firstName} ${mentee.lastName} (${mentee.email})` : '')}
              selectedItem={available.find((mentee) => mentee.id === chosenId) ?? null}
              shouldFilterItem={({ item, inputValue }) =>
                `${item.firstName} ${item.lastName} ${item.email}`.toLowerCase().includes((inputValue ?? '').toLowerCase())
              }
              disabled={!canAdd || !assignmentId || savingId !== null || removingId !== null}
              onChange={({ selectedItem }) => setChosenId(selectedItem?.id ?? '')}
            />

            <button
              type="button"
              className="cohort-mentees__add-button"
              disabled={!canAdd || !assignmentId || !chosenId || savingId !== null || removingId !== null}
              onClick={() => void handleAdd(chosenId)}
            >
              {savingId !== null ? 'Adding...' : 'Add mentee'}
            </button>
          </div>
        )}
      </section>

      {/* Removal confirmation */}
      {selectedMember && (
        <div
          className="cohort-mentees__dialog-overlay"
          role="presentation"
        >
          <div
            className="cohort-mentees__dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="remove-mentee-title"
            aria-describedby="remove-mentee-description"
          >
            <h3 id="remove-mentee-title">
              Remove mentee from cohort?
            </h3>

            <p id="remove-mentee-description">
              Are you sure you want to remove{' '}
              <strong>
                {selectedMember.mentee.firstName}{' '}
                {selectedMember.mentee.lastName}
              </strong>{' '}
              from this cohort?
            </p>

            <p>
              This will end their membership in this cohort.
              Their EmONC account and existing records will
              not be deleted.
            </p>

            <div className="cohort-mentees__dialog-actions">
              <button
                type="button"
                className="cohort-mentees__dialog-cancel"
                disabled={removingId !== null}
                onClick={() => setSelectedMember(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="cohort-mentees__dialog-confirm"
                disabled={
                  removingId !== null || !assignmentId
                }
                onClick={() => void handleRemove()}
              >
                {removingId !== null
                  ? 'Removing...'
                  : 'Yes, remove'}
              </button>
            </div>
          </div>
        </div>
      )}
      {historyFor && (
        <MenteeHistory
          menteeId={historyFor.id}
          menteeName={historyFor.name}
          onClose={() => setHistoryFor(null)}
        />
      )}
    </section>
  )
}

export default CohortMentees
