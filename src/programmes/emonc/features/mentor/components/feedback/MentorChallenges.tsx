
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'

import {
  Button,
  InlineNotification,
  Select,
  SelectItem,
  TextArea,
  TextInput,
} from '@carbon/react'

import { useAuth } from '../../../../../../app/auth/hooks/useAuth'

import {
  createMentorChallenge,
  getMentorChallenges,
} from '../../services/mentor-challenge.service'

import type {
  CreateMentorChallengePayload,
  MentorChallengeCategory,
  MentorChallengePriority,
  MentorChallengeRecord,
} from '../../types/mentor-challenge.types'

const categories: MentorChallengeCategory[] = [
  'TRAINING',
  'MENTORSHIP',
  'LEARNING_MATERIALS',
  'FACILITY',
  'EQUIPMENT',
  'ORGANIZATION',
  'TECHNICAL',
  'OTHER',
]

const priorities: MentorChallengePriority[] = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
]

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatDate(value: string): string {
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString()
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'The request could not be completed. Please try again.'
}

function MentorChallenges() {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null

  const facilities = useMemo(() => {
    const eligiblePlaces = user?.places?.filter(
      (assignment) =>
        assignment.level === 'FACILITY' &&
        assignment.place !== null &&
        assignment.roles.some(
          (role) => role.code === 'MENTOR' && role.module === 'EMONC',
        ),
    ) ?? []

    const uniqueFacilities = new Map<
      string,
      { id: string; name: string }
    >()

    eligiblePlaces.forEach((assignment) => {
      if (assignment.place) {
        uniqueFacilities.set(assignment.place.id, {
          id: assignment.place.id,
          name: assignment.place.name,
        })
      }
    })

    return Array.from(uniqueFacilities.values())
  }, [user])

  const [challenges, setChallenges] = useState<MentorChallengeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [facilityId, setFacilityId] = useState('')
  const [category, setCategory] = useState<MentorChallengeCategory | ''>('')
  const [priority, setPriority] = useState<MentorChallengePriority>('MEDIUM')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const challengeSummary = useMemo(() => ({
    total: challenges.length,
    reported: challenges.filter(
      (challenge) => challenge.status === 'REPORTED',
    ).length,
    underReview: challenges.filter(
      (challenge) => challenge.status === 'UNDER_REVIEW',
    ).length,
    resolved: challenges.filter(
      (challenge) => challenge.status === 'RESOLVED',
    ).length,
  }), [challenges])

  useEffect(() => {
    let cancelled = false

    getMentorChallenges()
      .then((records) => {
        if (!cancelled) {
          setChallenges(records)
          setLoadError(null)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(getErrorMessage(error))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [retryCount])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)
    setSuccessMessage(null)

    if (!facilityId || !category || !title.trim() || !description.trim()) {
      setSubmitError('Complete all required fields before submitting.')
      return
    }

    const payload: CreateMentorChallengePayload = {
      facilityId,
      category,
      priority,
      title: title.trim(),
      description: description.trim(),
    }

    setSubmitting(true)

    try {
      await createMentorChallenge(payload)

      setSuccessMessage('Your challenge has been submitted successfully.')
      setFormOpen(false)
      setFacilityId('')
      setCategory('')
      setPriority('MEDIUM')
      setTitle('')
      setDescription('')

      try {
        const records = await getMentorChallenges()
        setChallenges(records)
        setLoadError(null)
      } catch {
        setLoadError(
          'Your challenge was submitted, but the history could not be refreshed. Use Refresh to load it.',
        )
      }
    } catch (error) {
      setSubmitError(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  function handleRetry() {
    setLoading(true)
    setLoadError(null)
    setRetryCount((current) => current + 1)
  }

  return (
    <section className="mentor-feedback-workspace mentor-challenges">
      <div className="mentor-feedback-workspace__header">
        <div>
          <h2>Challenges and support needs</h2>
          <p>
            Report a challenge affecting mentorship, learning or service
            delivery and follow its review progress.
          </p>
        </div>

        <Button
          kind="primary"
          onClick={() => {
            setFormOpen((current) => !current)
            setSubmitError(null)
            setSuccessMessage(null)
          }}
        >
          {formOpen ? 'Close form' : 'Report a challenge'}
        </Button>
      </div>

      {successMessage && (
        <InlineNotification
          kind="success"
          lowContrast
          title="Submission received"
          subtitle={successMessage}
          hideCloseButton
        />
      )}

      {submitError && (
        <InlineNotification
          kind="error"
          lowContrast
          title="Unable to submit challenge"
          subtitle={submitError}
          hideCloseButton
        />
      )}

      {formOpen && (
        <form className="mentor-challenge-form" onSubmit={handleSubmit}>
          <div className="mentor-challenge-form__intro">
            <h3>Report a challenge</h3>
            <p>
              Provide the facility and details so your County Mentor/RH can
              review the issue.
            </p>
          </div>

          {facilities.length === 0 ? (
            <InlineNotification
              kind="warning"
              lowContrast
              title="No eligible facility assignment"
              subtitle="Your account has no available EmONC Mentor facility assignment. Contact your administrator if this is unexpected."
              hideCloseButton
            />
          ) : (
            <Select
              id="mentor-challenge-facility"
              labelText="Facility"
              value={facilityId}
              onChange={(event) => setFacilityId(event.currentTarget.value)}
              required
            >
              <SelectItem value="" text="Select a facility" />
              {facilities.map((facility) => (
                <SelectItem
                  key={facility.id}
                  value={facility.id}
                  text={facility.name}
                />
              ))}
            </Select>
          )}

          <div className="mentor-challenge-form__row">
            <Select
              id="mentor-challenge-category"
              labelText="Category"
              value={category}
              onChange={(event) =>
                setCategory(event.currentTarget.value as MentorChallengeCategory | '')
              }
              required
            >
              <SelectItem value="" text="Select a category" />
              {categories.map((item) => (
                <SelectItem
                  key={item}
                  value={item}
                  text={formatLabel(item)}
                />
              ))}
            </Select>

            <Select
              id="mentor-challenge-priority"
              labelText="Priority"
              value={priority}
              onChange={(event) =>
                setPriority(event.currentTarget.value as MentorChallengePriority)
              }
            >
              {priorities.map((item) => (
                <SelectItem
                  key={item}
                  value={item}
                  text={formatLabel(item)}
                />
              ))}
            </Select>
          </div>

          <TextInput
            id="mentor-challenge-title"
            labelText="Challenge title"
            value={title}
            maxLength={200}
            onChange={(event) => setTitle(event.currentTarget.value)}
            placeholder="Briefly describe the challenge"
            required
          />

          <TextArea
            id="mentor-challenge-description"
            labelText="Description"
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
            placeholder="Explain the challenge, its effect and any support needed."
            rows={5}
            required
          />

          <div className="mentor-challenge-form__actions">
            <Button
              kind="secondary"
              type="button"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              kind="primary"
              type="submit"
              disabled={submitting || facilities.length === 0}
            >
              {submitting ? 'Submitting...' : 'Submit challenge'}
            </Button>
          </div>
        </form>
      )}

      <div className="mentor-challenges__history">
        <div className="mentor-challenges__history-header">
          <h3>My reported challenges</h3>
          <Button
            kind="ghost"
            size="sm"
            onClick={handleRetry}
            disabled={loading}
          >
            Refresh
          </Button>
        </div>

        {!loading && !loadError && (
          <div className="mentor-challenge-summary">
            <div className="mentor-challenge-summary__card">
              <span>Total challenges</span>
              <strong>{challengeSummary.total}</strong>
            </div>

            <div className="mentor-challenge-summary__card">
              <span>Reported</span>
              <strong>{challengeSummary.reported}</strong>
            </div>

            <div className="mentor-challenge-summary__card">
              <span>Under review</span>
              <strong>{challengeSummary.underReview}</strong>
            </div>

            <div className="mentor-challenge-summary__card">
              <span>Resolved</span>
              <strong>{challengeSummary.resolved}</strong>
            </div>
          </div>
        )}

        {loading ? (
          <div className="mentor-feedback-state" role="status">
            <p>Loading your reported challenges...</p>
          </div>
        ) : loadError ? (
          <div className="mentor-feedback-state mentor-feedback-state--error" role="alert">
            <p>{loadError}</p>
          </div>
        ) : challenges.length === 0 ? (
          <div className="mentor-feedback-empty">
            <h3>No challenges reported</h3>
            <p>Challenges you submit will appear here.</p>
          </div>
        ) : (
          <div className="mentor-challenge-list">
            {challenges.map((challenge) => (
              <article className="mentor-challenge-card" key={challenge.id}>
                <div className="mentor-challenge-card__header">
                  <div>
                    <div className="mentor-challenge-card__tags">
                      <span>{formatLabel(challenge.category)}</span>
                      <span>{formatLabel(challenge.priority)}</span>
                      <span>{formatLabel(challenge.status)}</span>
                    </div>
                    <h4>{challenge.title}</h4>
                  </div>
                  <span className="mentor-challenge-card__date">
                    {formatDate(challenge.createdAt)}
                  </span>
                </div>

                <p className="mentor-challenge-card__description">
                  {challenge.description}
                </p>

                <div className="mentor-challenge-card__metadata">
                  <span>
                    Facility: <strong>{challenge.facility?.name ?? 'Unavailable'}</strong>
                  </span>
                  {challenge.cohort?.name && (
                    <span>
                      Cohort: <strong>{challenge.cohort.name}</strong>
                    </span>
                  )}
                  {challenge.trainingModule?.title && (
                    <span>
                      Module: <strong>{challenge.trainingModule.title}</strong>
                    </span>
                  )}
                </div>

                {challenge.reviewNotes && (
                  <div className="mentor-challenge-card__review">
                    <strong>County Mentor/RH review notes</strong>
                    <p>{challenge.reviewNotes}</p>
                  </div>
                )}

                {challenge.resolutionSummary && (
                  <div className="mentor-challenge-card__review">
                    <strong>Resolution summary</strong>
                    <p>{challenge.resolutionSummary}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export default MentorChallenges
