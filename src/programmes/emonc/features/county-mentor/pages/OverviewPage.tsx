
import { useEffect, useMemo, useState } from 'react'

import { Button } from '@carbon/react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'
import { countyProgressApi } from '../services/county-progress.api'
import { countyOverviewApi } from '../services/county-overview.api'
import { countyMentorsApi } from '../services/county-mentors.api'
import { countyMenteesApi } from '../services/county-mentees.api'
import { countyCohortsApi } from '../services/county-cohorts.api'
import type { CountyCohortSummaryResponse } from '../services/county-cohorts.api'

import type {
  CountyMentorProgressSummary,
  CountyProgressResponse,
} from '../types/county-progress.types'
import type {
  CountyChallengeRecord,
  CountyFeedbackRecord,
} from '../services/county-overview.api'

import '../styles/county-mentor-dashboard.scss'

interface OverviewPageProps {
  title: string
  onNavigate: (path: string) => void
}

type CountyMentorRecords = Awaited<
  ReturnType<typeof countyMentorsApi.getMentors>
>['mentors']

type CountyMenteeRecords = Awaited<
  ReturnType<typeof countyMenteesApi.getMentees>
>['mentees']

type ActivityRecord = {
  id: string
  title: string
  category: string
  status: string
  date: string
  priority?: string
}

type MentorPerformanceRecord = {
  id: string
  name: string
  progress: number
  cohorts: number
  mentees: number
}

function isValidPercentage(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 100
}

function getAverageRecordedProgress(
  progress: CountyProgressResponse | null,
): number | null {
  if (!progress || !Array.isArray(progress.menteeProgress)) {
    return null
  }

  const values = progress.menteeProgress
    .map((item) => item.progressPercentage)
    .filter(isValidPercentage)

  if (values.length === 0) {
    return null
  }

  const average =
    values.reduce((sum, value) => sum + value, 0) / values.length

  return Math.round(average * 10) / 10
}

function mapMentorPerformance(
  summaries: CountyMentorProgressSummary[] | undefined,
): MentorPerformanceRecord[] {
  if (!Array.isArray(summaries)) {
    return []
  }

  return summaries
    .filter(
      (item) =>
        Boolean(item.mentorId) &&
        Boolean(item.mentorName?.trim()) &&
        isValidPercentage(item.averageProgress),
    )
    .map((item) => ({
      id: item.mentorId,
      name: item.mentorName,
      progress: item.averageProgress,
      cohorts: item.totalCohorts,
      mentees: item.totalMentees,
    }))
}

function formatStatus(value: string): string {
  return value
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatDate(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }

  return new Intl.DateTimeFormat('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function isUnresolvedChallenge(
  status: CountyChallengeRecord['status'],
): boolean {
  return [
    'REPORTED',
    'UNDER_REVIEW',
    'ACKNOWLEDGED',
    'IN_PROGRESS',
  ].includes(status)
}

function isFeedbackAwaitingReview(
  status: CountyFeedbackRecord['status'],
): boolean {
  return status === 'SUBMITTED' || status === 'UNDER_REVIEW'
}

function OverviewPage({ onNavigate }: OverviewPageProps) {
  const { state } = useAuth()

  const user = state.status === 'signedIn' ? state.user : null

  const countyAssignment = user?.places?.find(
    (assignment) =>
      assignment.level === 'COUNTY' &&
      assignment.roles.some(
        (role) =>
          role.code === 'COUNTY_MENTOR_RH' &&
          role.module === 'EMONC',
      ),
  )

  const countyName =
    countyAssignment?.place?.name?.trim() || 'County not assigned'

  const countyAssignmentId =
    countyAssignment?.organizationAssignmentId ?? null

  const [progress, setProgress] =
    useState<CountyProgressResponse | null>(null)

  const [mentors, setMentors] =
    useState<CountyMentorRecords | null>(null)

  const [mentees, setMentees] =
    useState<CountyMenteeRecords | null>(null)

  const [challenges, setChallenges] =
    useState<CountyChallengeRecord[] | null>(null)

  const [feedback, setFeedback] =
    useState<CountyFeedbackRecord[] | null>(null)

  const [cohortSummary, setCohortSummary] =
    useState<CountyCohortSummaryResponse | null>(null)

  const [progressError, setProgressError] = useState(false)
  const [mentorsError, setMentorsError] = useState(false)
  const [menteesError, setMenteesError] = useState(false)
  const [challengesError, setChallengesError] = useState(false)
  const [feedbackError, setFeedbackError] = useState(false)
  const [cohortsError, setCohortsError] = useState(false)

  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [sortDescending, setSortDescending] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadOverview() {
      setLoading(true)

      if (!countyAssignmentId) {
        setProgress(null)
        setMentors(null)
        setMentees(null)
        setChallenges(null)
        setFeedback(null)
        setCohortSummary(null)

        setProgressError(true)
        setMentorsError(true)
        setMenteesError(true)
        setChallengesError(true)
        setFeedbackError(true)
        setCohortsError(true)

        setLoading(false)
        return
      }

      const results = await Promise.allSettled([
        countyProgressApi.getCountyProgress(),
        countyOverviewApi.getChallenges(),
        countyOverviewApi.getFeedback(),
        countyMentorsApi.getMentors(countyAssignmentId),
        countyMenteesApi.getMentees(countyAssignmentId),
        countyCohortsApi.getSummary(countyAssignmentId),
      ] as const)

      if (cancelled) {
        return
      }

      const [
        progressResult,
        challengesResult,
        feedbackResult,
        mentorsResult,
        menteesResult,
        cohortsResult,
      ] = results

      if (progressResult.status === 'fulfilled') {
        setProgress(progressResult.value)
        setProgressError(false)
      } else {
        setProgress(null)
        setProgressError(true)
      }

      if (challengesResult.status === 'fulfilled') {
        setChallenges(challengesResult.value)
        setChallengesError(false)
      } else {
        setChallenges(null)
        setChallengesError(true)
      }

      if (feedbackResult.status === 'fulfilled') {
        setFeedback(feedbackResult.value)
        setFeedbackError(false)
      } else {
        setFeedback(null)
        setFeedbackError(true)
      }

      if (mentorsResult.status === 'fulfilled') {
        setMentors(mentorsResult.value.mentors)
        setMentorsError(false)
      } else {
        setMentors(null)
        setMentorsError(true)
      }

      if (menteesResult.status === 'fulfilled') {
        setMentees(menteesResult.value.mentees)
        setMenteesError(false)
      } else {
        setMentees(null)
        setMenteesError(true)
      }

      if (cohortsResult.status === 'fulfilled') {
        setCohortSummary(cohortsResult.value)
        setCohortsError(false)
      } else {
        setCohortSummary(null)
        setCohortsError(true)
      }

      setLoading(false)
    }

    void loadOverview()

    return () => {
      cancelled = true
    }
  }, [countyAssignmentId, refreshKey])

  const averageProgress = getAverageRecordedProgress(progress)

  const mentorPerformance = useMemo(() => {
    const records = mapMentorPerformance(progress?.mentorSummaries)

    return [...records].sort((a, b) =>
      sortDescending
        ? b.progress - a.progress
        : a.progress - b.progress,
    )
  }, [progress?.mentorSummaries, sortDescending])

  const unresolvedChallenges = useMemo(
    () =>
      challenges?.filter((item) =>
        isUnresolvedChallenge(item.status),
      ) ?? [],
    [challenges],
  )

  const pendingFeedback = useMemo(
    () =>
      feedback?.filter((item) =>
        isFeedbackAwaitingReview(item.status),
      ) ?? [],
    [feedback],
  )

  const feedbackActivity = useMemo<ActivityRecord[]>(
    () =>
      [...(feedback ?? [])]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime(),
        )
        .slice(0, 5)
        .map((item) => ({
          id: item.id,
          title: item.subject,
          category: item.category,
          status: formatStatus(item.status),
          date: item.createdAt,
        })),
    [feedback],
  )

  const challengeActivity = useMemo<ActivityRecord[]>(
    () =>
      [...(challenges ?? [])]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime(),
        )
        .slice(0, 5)
        .map((item) => ({
          id: item.id,
          title: item.title,
          category: item.category,
          status: formatStatus(item.status),
          date: item.createdAt,
          priority: formatStatus(item.priority),
        })),
    [challenges],
  )

  const mentorSummaryState = (() => {
    if (loading) {
      return 'Loading mentor progress records'
    }

    if (progressError || progress === null) {
      return 'Progress service unavailable'
    }

    if (!Array.isArray(progress.mentorSummaries)) {
      return 'Mentor progress summaries unavailable'
    }

    if (progress.mentorSummaries.length === 0) {
      return 'No mentor progress records'
    }

    if (mentorPerformance.length === 0) {
      return 'No usable mentor progress records'
    }

    return `${mentorPerformance.length} mentors with recorded progress`
  })()

  const mentorEmptyState = (() => {
    if (loading) {
      return {
        title: 'Loading mentor progress',
        description: 'Retrieving county mentor progress summaries.',
        unavailable: false,
      }
    }

    if (progressError || progress === null) {
      return {
        title: 'Mentor performance unavailable',
        description:
          'The county progress service could not return mentor performance records.',
        unavailable: true,
      }
    }

    if (!Array.isArray(progress.mentorSummaries)) {
      return {
        title: 'Mentor progress summaries unavailable',
        description:
          'The progress response did not include mentor summary records.',
        unavailable: true,
      }
    }

    if (progress.mentorSummaries.length === 0) {
      return {
        title: 'No mentor progress records',
        description:
          'Mentor comparisons will appear when mentors have recorded progress.',
        unavailable: false,
      }
    }

    return {
      title: 'No usable mentor progress records',
      description:
        'The returned mentor summaries do not contain valid mentor names and progress percentages.',
      unavailable: false,
    }
  })()

  const refreshOverview = () => {
    setRefreshKey((current) => current + 1)
  }

  const registeredMentorCount =
    loading || mentorsError || mentors === null
      ? '—'
      : mentors.length.toLocaleString()

  const registeredMenteeCount =
    loading || menteesError || mentees === null
      ? '—'
      : mentees.length.toLocaleString()

  const challengeCount =
    loading || challengesError || challenges === null
      ? '—'
      : unresolvedChallenges.length

  const feedbackCount =
    loading || feedbackError || feedback === null
      ? '—'
      : pendingFeedback.length

  return (
    <main className="county-overview">
      <header className="county-overview__header">
        <div className="county-overview__header-main">
          <div className="county-overview__eyebrow">
            EmONC Mentorship Programme
          </div>

          <h1>{countyName}</h1>

          <p>
            Monitor mentorship activities, track progress and coordinate
            support across the county.
          </p>

          <span className="county-overview__role-label">
            County Mentor
          </span>
        </div>

        <div className="county-overview__header-side">
          <Button
            kind="ghost"
            size="sm"
            disabled={loading}
            onClick={refreshOverview}
          >
            {loading ? 'Refreshing...' : 'Refresh overview'}
          </Button>
        </div>
      </header>

      {/* 01 — Programme performance */}
      <section className="county-overview__section county-overview__section--performance">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-index">
              01 / PROGRAMME
            </span>

            <h2>County programme at a glance</h2>

            <p>
              Participation and recorded mentorship progress across available
              county records.
            </p>
          </div>
        </div>

        <div className="county-overview__metric-grid">
          <article className="county-overview__metric">
            <div className="county-overview__metric-heading">
              <span>Mentors</span>
              <span className="county-overview__metric-label">
                REGISTERED
              </span>
            </div>

            <strong>{registeredMentorCount}</strong>

            <span className="county-overview__metric-caption">
              {loading
                ? 'Loading county records'
                : mentorsError || mentors === null
                  ? 'Data unavailable'
                  : 'Registered in this county'}
            </span>
          </article>

          <article className="county-overview__metric">
            <div className="county-overview__metric-heading">
              <span>Mentees</span>
              <span className="county-overview__metric-label">
                REGISTERED
              </span>
            </div>

            <strong>{registeredMenteeCount}</strong>

            <span className="county-overview__metric-caption">
              {loading
                ? 'Loading county records'
                : menteesError || mentees === null
                  ? 'Data unavailable'
                  : 'Registered in this county'}
            </span>
          </article>

          <article className="county-overview__metric county-overview__metric--emphasis">
            <div className="county-overview__metric-heading">
              <span>Recorded progress</span>
              <span className="county-overview__metric-label">
                COUNTY AVERAGE
              </span>
            </div>

            <strong>
              {loading
                ? '—'
                : progressError || averageProgress === null
                  ? '—'
                  : `${averageProgress}%`}
            </strong>

            <span className="county-overview__metric-caption">
              {loading
                ? 'Loading progress records'
                : progressError
                  ? 'Data unavailable'
                  : averageProgress === null
                    ? 'No recorded progress'
                    : 'Across progress records'}
            </span>
          </article>

          <article className="county-overview__metric">
            <div className="county-overview__metric-heading">
              <span>Cohorts</span>
              <span className="county-overview__metric-label">
                REGISTERED
              </span>
            </div>

            <strong>
              {loading || cohortsError || cohortSummary === null
                ? '—'
                : cohortSummary.summary.totalCohorts.toLocaleString()}
            </strong>

            <span className="county-overview__metric-caption">
              {loading
                ? 'Loading county cohort records'
                : cohortsError || cohortSummary === null
                  ? 'Data unavailable'
                  : 'Cohorts represented in this county'}
            </span>
          </article>
        </div>

        {(progressError || mentorsError || menteesError || cohortsError) && (
          <div className="county-overview__error" role="alert">
            <span>
              Some county figures are unavailable. Check county report
              permissions and try again.
            </span>

            <Button
              kind="ghost"
              size="sm"
              onClick={refreshOverview}
            >
              Retry
            </Button>
          </div>
        )}
      </section>

      {/* 02 — County operational priorities */}
      <section className="county-overview__section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-index">
              02 / PRIORITIES
            </span>

            <h2>Where intervention is needed</h2>

            <p>
              County-scoped challenges and feedback requiring review or
              follow-up.
            </p>
          </div>
        </div>

        <div className="county-overview__priority-grid">
          <article className="county-overview__priority-card county-overview__priority-card--challenge">
            <div className="county-overview__priority-top">
              <span className="county-overview__priority-kicker">
                FOLLOW-UP
              </span>

              <span className="county-overview__availability">
                {loading
                  ? 'Loading'
                  : challengesError || challenges === null
                    ? 'Unavailable'
                    : 'CHALLENGES'}
              </span>
            </div>

            <div className="county-overview__priority-number">
              {challengeCount}
            </div>

            <h3>Unresolved challenges</h3>

            <p>
              Reported issues requiring county review or action.
            </p>

            <div className="county-overview__priority-bottom">
              <span
                className={`county-overview__availability ${
                  challengesError
                    ? 'county-overview__availability--error'
                    : ''
                }`}
              >
                {loading
                  ? 'Loading records'
                  : challengesError || challenges === null
                    ? 'Data unavailable'
                    : unresolvedChallenges.length === 0
                      ? 'No unresolved records'
                      : 'Open follow-up records'}
              </span>

              <Button
                kind="ghost"
                size="sm"
                onClick={() => onNavigate('/county-mentor/feedback')}
              >
                View challenges and feedback
              </Button>
            </div>
          </article>

          <article className="county-overview__priority-card county-overview__priority-card--feedback">
            <div className="county-overview__priority-top">
              <span className="county-overview__priority-kicker">
                REVIEW
              </span>

              <span className="county-overview__availability">
                {loading
                  ? 'Loading'
                  : feedbackError || feedback === null
                    ? 'Unavailable'
                    : 'FEEDBACK'}
              </span>
            </div>

            <div className="county-overview__priority-number">
              {feedbackCount}
            </div>

            <h3>Feedback awaiting review</h3>

            <p>
              Submitted and under-review county feedback.
            </p>

            <div className="county-overview__priority-bottom">
              <span
                className={`county-overview__availability ${
                  feedbackError
                    ? 'county-overview__availability--error'
                    : ''
                }`}
              >
                {loading
                  ? 'Loading records'
                  : feedbackError || feedback === null
                    ? 'Data unavailable'
                    : pendingFeedback.length === 0
                      ? 'No feedback awaiting review'
                      : 'Review queue'}
              </span>

              <Button
                kind="ghost"
                size="sm"
                onClick={() => onNavigate('/county-mentor/feedback')}
              >
                Review feedback
              </Button>
            </div>
          </article>
        </div>

        {(challengesError || feedbackError) && (
          <div className="county-overview__error" role="alert">
            <span>
              Some county priority records are unavailable. Check county
              access permissions and try again.
            </span>

            <Button
              kind="ghost"
              size="sm"
              onClick={refreshOverview}
            >
              Retry
            </Button>
          </div>
        )}
      </section>

      {/* 03 — Mentorship performance */}
      <section className="county-overview__section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-index">
              03 / MENTORSHIP
            </span>

            <h2>Mentor progress comparison</h2>

            <p>
              Compare average recorded progress across county mentors.
            </p>
          </div>
        </div>

        <div className="county-overview__panel">
          <div className="county-overview__panel-toolbar">
            <div>
              <strong>Mentor performance</strong>

              <span>{mentorSummaryState}</span>
            </div>

            <Button
              kind="tertiary"
              size="sm"
              disabled={mentorPerformance.length < 2}
              onClick={() =>
                setSortDescending((current) => !current)
              }
            >
              {sortDescending
                ? 'Highest progress first'
                : 'Lowest progress first'}
            </Button>
          </div>

          {mentorPerformance.length === 0 ? (
            <div className="county-overview__empty">
              <strong>{mentorEmptyState.title}</strong>

              <p>{mentorEmptyState.description}</p>

              {!loading &&
                (progressError || progress === null) && (
                  <Button
                    kind="ghost"
                    size="sm"
                    onClick={refreshOverview}
                  >
                    Retry
                  </Button>
                )}
            </div>
          ) : (
            <div className="county-overview__mentor-list">
              {mentorPerformance.map((mentor, index) => (
                <article
                  className="county-overview__mentor-row"
                  key={mentor.id}
                >
                  <span className="county-overview__mentor-rank">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  <div className="county-overview__mentor-info">
                    <strong>{mentor.name}</strong>

                    <span>
                      {mentor.cohorts} cohorts · {mentor.mentees} mentees
                    </span>
                  </div>

                  <div
                    className="county-overview__mentor-track"
                    role="progressbar"
                    aria-label={`${mentor.name} average recorded progress`}
                    aria-valuenow={mentor.progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span
                      style={{
                        width: `${mentor.progress}%`,
                      }}
                    />
                  </div>

                  <strong className="county-overview__mentor-value">
                    {mentor.progress}%
                  </strong>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 04 — County activity stream */}
      <section className="county-overview__section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-index">
              04 / RECENT ACTIVITY
            </span>

            <h2>Latest programme updates</h2>

            <p>
              Recent feedback received and challenges reported in the county.
            </p>
          </div>
        </div>

        <div className="county-overview__activity-grid">
          <div className="county-overview__panel county-overview__activity-panel">
            <div className="county-overview__activity-heading">
              <div>
                <h3>Feedback received</h3>

                <p>
                  Subject, category, status and submission date.
                </p>
              </div>

              <span className="county-overview__activity-count">
                {loading
                  ? '—'
                  : feedbackError || feedback === null
                    ? '—'
                    : feedback.length}
              </span>
            </div>

            {loading ? (
              <div className="county-overview__activity-empty">
                Loading feedback records...
              </div>
            ) : feedbackError || feedback === null ? (
              <div className="county-overview__activity-empty">
                Feedback records unavailable.
              </div>
            ) : feedbackActivity.length === 0 ? (
              <div className="county-overview__activity-empty">
                No feedback records returned.
              </div>
            ) : (
              <div className="county-overview__activity-list">
                {feedbackActivity.map((item) => (
                  <article
                    className="county-overview__activity-item"
                    key={item.id}
                  >
                    <div className="county-overview__activity-item-main">
                      <strong>{item.title}</strong>

                      <span>{item.category}</span>

                      <time dateTime={item.date}>
                        {formatDate(item.date)}
                      </time>
                    </div>

                    <span className="county-overview__record-status">
                      {item.status}
                    </span>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="county-overview__panel county-overview__activity-panel">
            <div className="county-overview__activity-heading">
              <div>
                <h3>Challenges reported</h3>

                <p>
                  Challenge title, priority, status and reporting date.
                </p>
              </div>

              <span className="county-overview__activity-count">
                {loading
                  ? '—'
                  : challengesError || challenges === null
                    ? '—'
                    : challenges.length}
              </span>
            </div>

            {loading ? (
              <div className="county-overview__activity-empty">
                Loading challenge records...
              </div>
            ) : challengesError || challenges === null ? (
              <div className="county-overview__activity-empty">
                Challenge records unavailable.
              </div>
            ) : challengeActivity.length === 0 ? (
              <div className="county-overview__activity-empty">
                No challenge records returned.
              </div>
            ) : (
              <div className="county-overview__activity-list">
                {challengeActivity.map((item) => (
                  <article
                    className="county-overview__activity-item"
                    key={item.id}
                  >
                    <div className="county-overview__activity-item-main">
                      <strong>{item.title}</strong>

                      <span>
                        {item.category}
                        {item.priority
                          ? ` · ${item.priority} priority`
                          : ''}
                      </span>

                      <time dateTime={item.date}>
                        {formatDate(item.date)}
                      </time>
                    </div>

                    <span className="county-overview__record-status">
                      {item.status}
                    </span>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>

        {(feedbackError || challengesError) && (
          <p
            className="county-overview__activity-warning"
            role="status"
          >
            Some activity records could not be loaded. The activity stream
            may be incomplete.
          </p>
        )}
      </section>

      {/* 05 — Management workspace */}
      <section className="county-overview__section county-overview__management-section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-index">
              05 / MANAGEMENT
            </span>

            <h2>County programme management</h2>

            <p>
              Access the teams and operational areas you coordinate.
            </p>
          </div>
        </div>

        <div className="county-overview__management-grid">
          <button
            type="button"
            className="county-overview__management-card"
            onClick={() => onNavigate('/county-mentor/mentors')}
          >
            <span className="county-overview__management-card-copy">
              <strong>Mentor management</strong>
              <small>Manage county mentors</small>
            </span>

            <span aria-hidden="true">→</span>
          </button>

          <button
            type="button"
            className="county-overview__management-card"
            onClick={() => onNavigate('/county-mentor/mentees')}
          >
            <span className="county-overview__management-card-copy">
              <strong>Mentee management</strong>
              <small>Manage mentees</small>
            </span>

            <span aria-hidden="true">→</span>
          </button>

          <button
            type="button"
            className="county-overview__management-card"
            onClick={() => onNavigate('/county-mentor/cohorts')}
          >
            <span className="county-overview__management-card-copy">
              <strong>Cohort management</strong>
              <small>View county cohorts</small>
            </span>

            <span aria-hidden="true">→</span>
          </button>

          <button
            type="button"
            className="county-overview__management-card"
            onClick={() => onNavigate('/county-mentor/facilities')}
          >
            <span className="county-overview__management-card-copy">
              <strong>Facility management</strong>
              <small>View county facilities</small>
            </span>

            <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      <footer className="county-overview__footer">
        <span>EmONC Mentorship Training System</span>
      </footer>
    </main>
  )
}

export default OverviewPage
