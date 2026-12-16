import { useEffect, useMemo, useState } from 'react'

import {
  Activity,
  ArrowRight,
  Building,
  Chat,
  ChartLine,
  Renew,
  User,
  UserMultiple,
  WarningAlt,
} from '@carbon/icons-react'
import { Button } from '@carbon/react'

import { countyProgressApi } from '../services/county-progress.api'
import { countyOverviewApi } from '../services/county-overview.api'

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

type ActivityRecord = {
  id: string
  title: string
  category: string
  status: string
  date: string
  priority?: string
}

function isValidPercentage(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 100
}

function getAverageRecordedProgress(
  progress: CountyProgressResponse | null,
): number | null {
  if (!progress || !Array.isArray(progress.menteeProgress)) return null

  const values = progress.menteeProgress
    .map((item) => item.progressPercentage)
    .filter(isValidPercentage)

  if (values.length === 0) return null

  const average = values.reduce((sum, value) => sum + value, 0) / values.length

  return Math.round(average * 10) / 10
}

function mapMentorPerformance(
  summaries: CountyMentorProgressSummary[] | undefined,
) {
  if (!Array.isArray(summaries)) return []

  return summaries
    .filter(
      (item) =>
        Boolean(item.mentorId) &&
        Boolean(item.mentorName) &&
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

  if (Number.isNaN(date.getTime())) return 'Date unavailable'

  return new Intl.DateTimeFormat('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function getLatestUpdate(
  challenges: CountyChallengeRecord[] | null,
  feedback: CountyFeedbackRecord[] | null,
): string | null {
  const timestamps = [
    ...(challenges ?? []).map((item) => item.updatedAt),
    ...(feedback ?? []).map((item) => item.updatedAt),
  ]
    .map((value) => new Date(value).getTime())
    .filter((value) => Number.isFinite(value))

  if (timestamps.length === 0) return null

  return new Date(Math.max(...timestamps)).toISOString()
}

function isUnresolvedChallenge(status: CountyChallengeRecord['status']) {
  return [
    'REPORTED',
    'UNDER_REVIEW',
    'ACKNOWLEDGED',
    'IN_PROGRESS',
  ].includes(status)
}

function isFeedbackAwaitingReview(status: CountyFeedbackRecord['status']) {
  return status === 'SUBMITTED' || status === 'UNDER_REVIEW'
}

function OverviewPage({ title, onNavigate }: OverviewPageProps) {
  const [progress, setProgress] = useState<CountyProgressResponse | null>(null)
  const [challenges, setChallenges] = useState<CountyChallengeRecord[] | null>(
    null,
  )
  const [feedback, setFeedback] = useState<CountyFeedbackRecord[] | null>(null)

  const [progressError, setProgressError] = useState(false)
  const [challengesError, setChallengesError] = useState(false)
  const [feedbackError, setFeedbackError] = useState(false)

  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [sortDescending, setSortDescending] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadOverview() {
      setLoading(true)

      const results = await Promise.allSettled([
        countyProgressApi.getCountyProgress(),
        countyOverviewApi.getChallenges(),
        countyOverviewApi.getFeedback(),
      ])

      if (cancelled) return

      const [progressResult, challengesResult, feedbackResult] = results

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

      setLoading(false)
    }

    void loadOverview()

    return () => {
      cancelled = true
    }
  }, [refreshKey])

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
    () => challenges?.filter((item) => isUnresolvedChallenge(item.status)) ?? [],
    [challenges],
  )

  const pendingFeedback = useMemo(
    () => feedback?.filter((item) => isFeedbackAwaitingReview(item.status)) ?? [],
    [feedback],
  )

  const latestUpdate = getLatestUpdate(challenges, feedback)

  const feedbackActivity = useMemo<ActivityRecord[]>(
    () =>
      [...(feedback ?? [])]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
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
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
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

  const liveSources = [
    !progressError && progress !== null,
    !challengesError && challenges !== null,
    !feedbackError && feedback !== null,
  ].filter(Boolean).length

  const dataState =
    loading
      ? 'Loading county records'
      : liveSources === 3
        ? 'Live data'
        : liveSources > 0
          ? 'Partially available'
          : 'Data unavailable'

  return (
    <main className="county-overview">
      <header className="county-overview__header">
        <div className="county-overview__header-main">
          <div className="county-overview__eyebrow">
            <span className="county-overview__eyebrow-dot" />
            EMONC MENTORSHIP
            <span className="county-overview__eyebrow-separator">/</span>
            COUNTY MANAGEMENT
          </div>

          <h1>{title}</h1>

          <p>
            Monitor mentorship delivery, identify programme gaps and
            coordinate county-level action.
          </p>
        </div>

        <div className="county-overview__header-side">
          <div className="county-overview__workspace">
            <span className="county-overview__workspace-icon">
              <Building size={17} />
            </span>
            <span>
              <strong>County workspace</strong>
              <small>County Mentor / RH</small>
            </span>
          </div>

          <div className="county-overview__header-status">
            <span
              className={`county-overview__status-dot county-overview__status-dot--${liveSources === 3 ? 'live' : liveSources > 0 ? 'partial' : 'unavailable'}`}
            />
            <span>{dataState}</span>
          </div>

          <div className="county-overview__updated">
            <span>Last updated</span>
            <strong>
              {latestUpdate ? formatDate(latestUpdate) : 'Not provided by available services'}
            </strong>
          </div>

          <Button
            kind="ghost"
            size="sm"
            renderIcon={Renew}
            disabled={loading}
            onClick={() => setRefreshKey((current) => current + 1)}
          >
            Refresh
          </Button>
        </div>
      </header>

      {/* 01 — Programme performance */}
      <section className="county-overview__section county-overview__section--performance">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-index">01 / PROGRAMME PERFORMANCE</span>
            <h2>County programme at a glance</h2>
            <p>Participation and recorded mentorship progress across available county records.</p>
          </div>
          <span className="county-overview__source-label">Backend records</span>
        </div>

        <div className="county-overview__metric-grid">
          <article className="county-overview__metric">
            <div className="county-overview__metric-heading">
              <span>Mentors</span>
              <User size={19} />
            </div>
            <strong>
              {progressError ? '—' : progress?.totalMentors.toLocaleString() ?? '—'}
            </strong>
            <span className="county-overview__metric-caption">With recorded progress</span>
          </article>

          <article className="county-overview__metric">
            <div className="county-overview__metric-heading">
              <span>Mentees</span>
              <UserMultiple size={19} />
            </div>
            <strong>
              {progressError ? '—' : progress?.totalMentees.toLocaleString() ?? '—'}
            </strong>
            <span className="county-overview__metric-caption">With recorded progress</span>
          </article>

          <article className="county-overview__metric county-overview__metric--emphasis">
            <div className="county-overview__metric-heading">
              <span>Recorded progress</span>
              <ChartLine size={19} />
            </div>
            <strong>
              {progressError || averageProgress === null ? '—' : `${averageProgress}%`}
            </strong>
            <span className="county-overview__metric-caption">Across progress records</span>
          </article>

          <article className="county-overview__metric county-overview__metric--unavailable">
            <div className="county-overview__metric-heading">
              <span>Cohorts</span>
              <Building size={19} />
            </div>
            <strong>—</strong>
            <span className="county-overview__metric-caption">Not yet available</span>
            <span className="county-overview__metric-state">Endpoint not connected</span>
          </article>
        </div>

        <p className="county-overview__data-caption">
          Mentor and mentee totals reflect records represented in the county progress service;
          they are not a complete registered-user directory.
        </p>

        {progressError && (
          <div className="county-overview__error" role="alert">
            <WarningAlt size={17} />
            <span>Programme performance data could not be retrieved from the county progress service.</span>
            <Button kind="ghost" size="sm" onClick={() => setRefreshKey((value) => value + 1)}>
              Retry
            </Button>
          </div>
        )}
      </section>

      {/* 02 — County operational priorities */}
      <section className="county-overview__section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-index">02 / COUNTY OPERATIONAL PRIORITIES</span>
            <h2>Where intervention is needed</h2>
            <p>County-scoped challenges and feedback requiring review or follow-up.</p>
          </div>
          <span className="county-overview__source-label">County services</span>
        </div>

        <div className="county-overview__priority-grid">
          <article className="county-overview__priority-card county-overview__priority-card--challenge">
            <div className="county-overview__priority-top">
              <span className="county-overview__priority-icon">
                <WarningAlt size={20} />
              </span>
              <span className="county-overview__priority-kicker">FOLLOW-UP</span>
            </div>

            <div className="county-overview__priority-number">
              {challengesError ? '—' : challenges === null ? '—' : unresolvedChallenges.length}
            </div>

            <h3>Unresolved challenges</h3>
            <p>Reported issues requiring county review or action.</p>

            <div className="county-overview__priority-bottom">
              {challengesError ? (
                <span className="county-overview__availability county-overview__availability--error">Data unavailable</span>
              ) : challenges === null ? (
                <span className="county-overview__availability">Loading records</span>
              ) : (
                <span className="county-overview__availability">
                  {unresolvedChallenges.length === 0 ? 'No unresolved records' : 'Open follow-up records'}
                </span>
              )}
              <Button
                kind="ghost"
                size="sm"
                renderIcon={ArrowRight}
                onClick={() => onNavigate('/county-mentor/feedback')}
              >
                View feedback and challenges
              </Button>
            </div>
          </article>

          <article className="county-overview__priority-card county-overview__priority-card--feedback">
            <div className="county-overview__priority-top">
              <span className="county-overview__priority-icon">
                <Chat size={20} />
              </span>
              <span className="county-overview__priority-kicker">REVIEW</span>
            </div>

            <div className="county-overview__priority-number">
              {feedbackError ? '—' : feedback === null ? '—' : pendingFeedback.length}
            </div>

            <h3>Feedback awaiting review</h3>
            <p>Submitted and under-review county feedback.</p>

            <div className="county-overview__priority-bottom">
              {feedbackError ? (
                <span className="county-overview__availability county-overview__availability--error">Data unavailable</span>
              ) : feedback === null ? (
                <span className="county-overview__availability">Loading records</span>
              ) : (
                <span className="county-overview__availability">
                  {pendingFeedback.length === 0 ? 'No feedback awaiting review' : 'Review queue'}
                </span>
              )}
              <Button
                kind="ghost"
                size="sm"
                renderIcon={ArrowRight}
                onClick={() => onNavigate('/county-mentor/feedback')}
              >
                Review feedback
              </Button>
            </div>
          </article>
        </div>

        <p className="county-overview__integration-note">
          The counts above use live county-scoped backend records. The existing Feedback workspace
          has not yet been integrated with these records.
        </p>
      </section>

      {/* 03 — Mentorship performance */}
      <section className="county-overview__section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-index">03 / MENTORSHIP PERFORMANCE</span>
            <h2>Mentor progress comparison</h2>
            <p>Average recorded progress by mentor.</p>
          </div>
          <span className="county-overview__source-label">Backend records</span>
        </div>

        <div className="county-overview__panel">
          <div className="county-overview__panel-toolbar">
            <div>
              <strong>Mentor performance</strong>
              <span>
                {progressError
                  ? 'Progress service unavailable'
                  : `${mentorPerformance.length} mentor records`}
              </span>
            </div>

            <Button
              kind="tertiary"
              size="sm"
              disabled={mentorPerformance.length < 2}
              onClick={() => setSortDescending((current) => !current)}
            >
              Sort: {sortDescending ? 'Highest progress' : 'Lowest progress'}
            </Button>
          </div>

          {progressError ? (
            <div className="county-overview__empty">
              <WarningAlt size={20} />
              <strong>Mentor performance unavailable</strong>
              <p>The county progress service could not be reached.</p>
            </div>
          ) : mentorPerformance.length === 0 ? (
            <div className="county-overview__empty">
              <ChartLine size={20} />
              <strong>No mentor progress records</strong>
              <p>Actual mentor comparisons will appear when progress summaries are available.</p>
            </div>
          ) : (
            <div className="county-overview__mentor-list">
              {mentorPerformance.map((mentor, index) => (
                <article className="county-overview__mentor-row" key={mentor.id}>
                  <span className="county-overview__mentor-rank">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  <div className="county-overview__mentor-info">
                    <strong>{mentor.name}</strong>
                    <span>{mentor.cohorts} cohorts · {mentor.mentees} mentees</span>
                  </div>

                  <div
                    className="county-overview__mentor-track"
                    role="progressbar"
                    aria-label={`${mentor.name} average recorded progress`}
                    aria-valuenow={mentor.progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span style={{ width: `${mentor.progress}%` }} />
                  </div>

                  <strong className="county-overview__mentor-value">{mentor.progress}%</strong>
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
            <span className="county-overview__section-index">04 / COUNTY ACTIVITY STREAM</span>
            <h2>Latest programme updates</h2>
            <p>Recent feedback received and challenges reported in the county.</p>
          </div>
          <Activity size={20} className="county-overview__section-icon" />
        </div>

        <div className="county-overview__activity-grid">
          <div className="county-overview__panel county-overview__activity-panel">
            <div className="county-overview__activity-heading">
              <div>
                <span className="county-overview__activity-heading-icon county-overview__activity-heading-icon--feedback">
                  <Chat size={17} />
                </span>
                <div>
                  <h3>Feedback received</h3>
                  <p>Subject, category, status and submission date.</p>
                </div>
              </div>
              <span className="county-overview__activity-count">
                {feedbackError ? '—' : feedback === null ? '—' : feedback.length}
              </span>
            </div>

            {feedbackError ? (
              <div className="county-overview__activity-empty">Feedback records unavailable.</div>
            ) : feedback === null ? (
              <div className="county-overview__activity-empty">Loading feedback records...</div>
            ) : feedbackActivity.length === 0 ? (
              <div className="county-overview__activity-empty">No feedback records returned.</div>
            ) : (
              <div className="county-overview__activity-list">
                {feedbackActivity.map((item) => (
                  <article className="county-overview__activity-item" key={item.id}>
                    <div className="county-overview__activity-item-main">
                      <strong>{item.title}</strong>
                      <span>{item.category}</span>
                      <time dateTime={item.date}>{formatDate(item.date)}</time>
                    </div>
                    <span className="county-overview__record-status">{item.status}</span>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="county-overview__panel county-overview__activity-panel">
            <div className="county-overview__activity-heading">
              <div>
                <span className="county-overview__activity-heading-icon county-overview__activity-heading-icon--challenge">
                  <WarningAlt size={17} />
                </span>
                <div>
                  <h3>Challenges reported</h3>
                  <p>Challenge title, priority, status and reporting date.</p>
                </div>
              </div>
              <span className="county-overview__activity-count">
                {challengesError ? '—' : challenges === null ? '—' : challenges.length}
              </span>
            </div>

            {challengesError ? (
              <div className="county-overview__activity-empty">Challenge records unavailable.</div>
            ) : challenges === null ? (
              <div className="county-overview__activity-empty">Loading challenge records...</div>
            ) : challengeActivity.length === 0 ? (
              <div className="county-overview__activity-empty">No challenge records returned.</div>
            ) : (
              <div className="county-overview__activity-list">
                {challengeActivity.map((item) => (
                  <article className="county-overview__activity-item" key={item.id}>
                    <div className="county-overview__activity-item-main">
                      <strong>{item.title}</strong>
                      <span>
                        {item.category}
                        {item.priority ? ` · ${item.priority} priority` : ''}
                      </span>
                      <time dateTime={item.date}>{formatDate(item.date)}</time>
                    </div>
                    <span className="county-overview__record-status">{item.status}</span>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>

        {(feedbackError || challengesError) && (
          <p className="county-overview__activity-warning" role="status">
            Some activity records could not be loaded. The activity stream may be incomplete.
          </p>
        )}
      </section>

      {/* 05 — Management workspace */}
      <section className="county-overview__section county-overview__management-section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-index">05 / MANAGEMENT WORKSPACE</span>
            <h2>County programme management</h2>
            <p>Access the teams and operational areas you coordinate.</p>
          </div>
        </div>

        <div className="county-overview__management-grid">
          <button
            type="button"
            className="county-overview__management-card"
            onClick={() => onNavigate('/county-mentor/mentors')}
          >
            <span className="county-overview__management-card-icon"><User size={20} /></span>
            <span className="county-overview__management-card-copy">
              <strong>Mentor management</strong>
              <small>Manage county mentors</small>
            </span>
            <ArrowRight size={18} />
          </button>

          <button
            type="button"
            className="county-overview__management-card"
            onClick={() => onNavigate('/county-mentor/mentees')}
          >
            <span className="county-overview__management-card-icon"><UserMultiple size={20} /></span>
            <span className="county-overview__management-card-copy">
              <strong>Mentee management</strong>
              <small>Manage mentees</small>
            </span>
            <ArrowRight size={18} />
          </button>

          <button
            type="button"
            className="county-overview__management-card"
            onClick={() => onNavigate('/county-mentor/cohorts')}
          >
            <span className="county-overview__management-card-icon"><ChartLine size={20} /></span>
            <span className="county-overview__management-card-copy">
              <strong>Cohort management</strong>
              <small>View county cohorts</small>
            </span>
            <ArrowRight size={18} />
          </button>

          <button
            type="button"
            className="county-overview__management-card"
            onClick={() => onNavigate('/county-mentor/facilities')}
          >
            <span className="county-overview__management-card-icon"><Building size={20} /></span>
            <span className="county-overview__management-card-copy">
              <strong>Facility management</strong>
              <small>View facilities</small>
            </span>
            <ArrowRight size={18} />
          </button>
        </div>
      </section>

      <footer className="county-overview__footer">
        <span>EmONC Mentorship Training System</span>
        <span>County Mentor workspace</span>
      </footer>
    </main>
  )
}

export default OverviewPage
