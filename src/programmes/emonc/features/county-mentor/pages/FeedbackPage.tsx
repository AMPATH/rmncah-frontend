
import { useEffect, useMemo, useState } from 'react'

import {
  Button,
  Modal,
  Search,
  Select,
  SelectItem,
  Tag,
  TextArea,
} from '@carbon/react'

import {
  ArrowLeft,
  CheckmarkFilled,
  Chat,
  Send,
} from '@carbon/icons-react'

import { countyFeedbackApi } from '../services/county-feedback.api'
import { countyChallengesApi } from '../services/county-challenges.api'
import ChallengeActions from '../../../components/workflow/ChallengeActions'

import type {
  CountyChallengePriority,
  CountyChallengeRecord,
  CountyChallengeStatus,
  CountyFeedbackRecord,
  CountyFeedbackStatus,
} from '../types/feedback.types'

import '../styles/county-mentor-feedback.scss'

interface FeedbackPageProps {
  title: string
}

type ReviewTarget =
  | { type: 'Feedback'; id: string }
  | { type: 'Challenge'; id: string }

const feedbackStatuses: CountyFeedbackStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'RESPONDED',
  'CLOSED',
]

const challengeStatuses: CountyChallengeStatus[] = [
  'REPORTED',
  'UNDER_REVIEW',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'REJECTED',
]

const challengePriorities: CountyChallengePriority[] = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
]

const challengeTransitions: Record<
  CountyChallengeStatus,
  CountyChallengeStatus[]
> = {
  REPORTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['ACKNOWLEDGED', 'REJECTED'],
  ACKNOWLEDGED: ['IN_PROGRESS', 'REJECTED'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: [],
  REJECTED: [],
}

const feedbackCategories = [
  'TRAINING',
  'MENTORSHIP',
  'LEARNING_MATERIALS',
  'FACILITY',
  'ORGANIZATION',
  'GENERAL',
]

const challengeCategories = [
  'TRAINING',
  'MENTORSHIP',
  'LEARNING_MATERIALS',
  'FACILITY',
  'EQUIPMENT',
  'ORGANIZATION',
  'TECHNICAL',
  'OTHER',
]

function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not specified'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function getUserName(
  user: { firstName: string; lastName: string } | null | undefined,
): string {
  if (!user) return 'Not available'

  return `${user.firstName} ${user.lastName}`.trim() || 'Not available'
}

function statusTag(status: string) {
  const type =
    status === 'CLOSED' ||
    status === 'RESOLVED' ||
    status === 'RESPONDED'
      ? 'green'
      : status === 'IN_PROGRESS' ||
          status === 'UNDER_REVIEW' ||
          status === 'ACKNOWLEDGED'
        ? 'blue'
        : status === 'REJECTED'
          ? 'red'
          : 'warm-gray'

  return <Tag type={type}>{formatLabel(status)}</Tag>
}

function priorityTag(priority: CountyChallengePriority) {
  const type =
    priority === 'CRITICAL'
      ? 'red'
      : priority === 'HIGH'
        ? 'magenta'
        : priority === 'MEDIUM'
          ? 'blue'
          : 'gray'

  return <Tag type={type}>{formatLabel(priority)}</Tag>
}

function getFeedbackStatusOptions(
  status: CountyFeedbackStatus,
): CountyFeedbackStatus[] {
  if (status === 'SUBMITTED') return ['UNDER_REVIEW']
  if (status === 'UNDER_REVIEW') return ['RESPONDED']
  return []
}

function FeedbackPage({ title }: FeedbackPageProps) {
  const [feedbackRecords, setFeedbackRecords] = useState<
    CountyFeedbackRecord[]
  >([])

  const [challengeRecords, setChallengeRecords] = useState<
    CountyChallengeRecord[]
  >([])

  const [loading, setLoading] = useState(true)
  const [feedbackError, setFeedbackError] = useState('')
  const [challengeError, setChallengeError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [typeFilter, setTypeFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')

  const [selectedRecord, setSelectedRecord] =
    useState<ReviewTarget | null>(null)

  const [reviewTarget, setReviewTarget] =
    useState<ReviewTarget | null>(null)

  const [reviewModalOpen, setReviewModalOpen] = useState(false)
  const [closeModalOpen, setCloseModalOpen] = useState(false)
  const [closeFeedbackId, setCloseFeedbackId] = useState<string | null>(null)

  const [reviewStatus, setReviewStatus] = useState('')
  const [reviewPriority, setReviewPriority] =
    useState<CountyChallengePriority>('MEDIUM')
  const [reviewNotes, setReviewNotes] = useState('')
  const [reviewResponse, setReviewResponse] = useState('')
  const [resolutionSummary, setResolutionSummary] = useState('')
  const [actionError, setActionError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true

    void Promise.allSettled([
      countyFeedbackApi.getAll(),
      countyChallengesApi.getAll(),
    ]).then(([feedbackResult, challengeResult]) => {
      if (!active) return

      if (feedbackResult.status === 'fulfilled') {
        setFeedbackRecords(feedbackResult.value)
        setFeedbackError('')
      } else {
        setFeedbackError(
          feedbackResult.reason instanceof Error
            ? feedbackResult.reason.message
            : 'Unable to load county feedback.',
        )
      }

      if (challengeResult.status === 'fulfilled') {
        setChallengeRecords(challengeResult.value)
        setChallengeError('')
      } else {
        setChallengeError(
          challengeResult.reason instanceof Error
            ? challengeResult.reason.message
            : 'Unable to load county challenges.',
        )
      }

      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [refreshKey])

  const filteredFeedback = useMemo(() => {
    const searchTerm = search.toLowerCase().trim()

    const feedbackItems = feedbackRecords
      .filter((record) => {
        const matchesSearch =
          !searchTerm ||
          record.subject.toLowerCase().includes(searchTerm) ||
          record.description.toLowerCase().includes(searchTerm) ||
          getUserName(record.submittedBy).toLowerCase().includes(searchTerm) ||
          record.category.toLowerCase().includes(searchTerm)

        const matchesStatus =
          statusFilter === 'All' || record.status === statusFilter

        const matchesType = typeFilter === 'All' || typeFilter === 'Feedback'

        const matchesCategory =
          categoryFilter === 'All' || record.category === categoryFilter

        return (
          matchesSearch &&
          matchesStatus &&
          matchesType &&
          matchesCategory
        )
      })
      .map((record) => ({
        type: 'Feedback' as const,
        record,
      }))

    const challengeItems = challengeRecords
      .filter((record) => {
        const matchesSearch =
          !searchTerm ||
          record.title.toLowerCase().includes(searchTerm) ||
          record.description.toLowerCase().includes(searchTerm) ||
          getUserName(record.reportedBy).toLowerCase().includes(searchTerm) ||
          record.category.toLowerCase().includes(searchTerm) ||
          record.facility.name.toLowerCase().includes(searchTerm)

        const matchesStatus =
          statusFilter === 'All' || record.status === statusFilter

        const matchesType =
          typeFilter === 'All' || typeFilter === 'Challenge'

        const matchesPriority =
          priorityFilter === 'All' || record.priority === priorityFilter

        const matchesCategory =
          categoryFilter === 'All' || record.category === categoryFilter

        return (
          matchesSearch &&
          matchesStatus &&
          matchesType &&
          matchesPriority &&
          matchesCategory
        )
      })
      .map((record) => ({
        type: 'Challenge' as const,
        record,
      }))

    return [...feedbackItems, ...challengeItems].sort(
      (a, b) =>
        new Date(b.record.updatedAt).getTime() -
        new Date(a.record.updatedAt).getTime(),
    )
  }, [
    feedbackRecords,
    challengeRecords,
    search,
    statusFilter,
    typeFilter,
    priorityFilter,
    categoryFilter,
  ])

  const summary = useMemo(() => {
    const pendingFeedback = feedbackRecords.filter(
      (record) => record.status === 'SUBMITTED',
    ).length

    const pendingChallenges = challengeRecords.filter(
      (record) => record.status === 'REPORTED',
    ).length

    const inProgressChallenges = challengeRecords.filter((record) =>
      ['UNDER_REVIEW', 'ACKNOWLEDGED', 'IN_PROGRESS'].includes(record.status),
    ).length

    const resolvedFeedback = feedbackRecords.filter((record) =>
      ['RESPONDED', 'CLOSED'].includes(record.status),
    ).length

    const resolvedChallenges = challengeRecords.filter((record) =>
      ['RESOLVED', 'CLOSED'].includes(record.status),
    ).length

    return {
      total: feedbackRecords.length + challengeRecords.length,
      challenges: challengeRecords.length,
      pending: pendingFeedback + pendingChallenges,
      inProgress: inProgressChallenges,
      resolved: resolvedFeedback + resolvedChallenges,
      urgent: challengeRecords.filter(
        (record) => record.priority === 'CRITICAL',
      ).length,
    }
  }, [feedbackRecords, challengeRecords])

  const selectedFeedback =
    selectedRecord?.type === 'Feedback'
      ? feedbackRecords.find((record) => record.id === selectedRecord.id) ?? null
      : null

  const selectedChallenge =
    selectedRecord?.type === 'Challenge'
      ? challengeRecords.find((record) => record.id === selectedRecord.id) ?? null
      : null

  function openFeedbackReview(record: CountyFeedbackRecord) {
    const options = getFeedbackStatusOptions(record.status)

    if (options.length === 0) return

    setReviewTarget({ type: 'Feedback', id: record.id })
    setReviewStatus(options[0])
    setReviewResponse('')
    setReviewNotes('')
    setResolutionSummary('')
    setActionError('')
    setReviewModalOpen(true)
  }

  function openChallengeReview(record: CountyChallengeRecord) {
    const options = challengeTransitions[record.status]

    if (options.length === 0) return

    setReviewTarget({ type: 'Challenge', id: record.id })
    setReviewStatus(options[0])
    setReviewPriority(record.priority)
    setReviewNotes(record.reviewNotes ?? '')
    setResolutionSummary(record.resolutionSummary ?? '')
    setReviewResponse('')
    setActionError('')
    setReviewModalOpen(true)
  }

  function openCloseFeedback(record: CountyFeedbackRecord) {
    setCloseFeedbackId(record.id)
    setActionError('')
    setCloseModalOpen(true)
  }

  function closeReviewModal() {
    if (saving) return

    setReviewModalOpen(false)
    setReviewTarget(null)
    setActionError('')
  }

  async function handleSubmitReview() {
    if (!reviewTarget || !reviewStatus) return

    if (
      reviewTarget.type === 'Feedback' &&
      reviewStatus === 'RESPONDED' &&
      !reviewResponse.trim()
    ) {
      setActionError('Enter a response before marking feedback as responded.')
      return
    }

    if (
      reviewTarget.type === 'Challenge' &&
      reviewStatus === 'RESOLVED' &&
      !resolutionSummary.trim()
    ) {
      setActionError(
        'Enter a resolution summary before marking the challenge as resolved.',
      )
      return
    }

    setSaving(true)
    setActionError('')

    try {
      if (reviewTarget.type === 'Feedback') {
        await countyFeedbackApi.review(reviewTarget.id, {
          status: reviewStatus as 'UNDER_REVIEW' | 'RESPONDED',
          ...(reviewStatus === 'RESPONDED'
            ? { response: reviewResponse.trim() }
            : {}),
        })
      } else {
        await countyChallengesApi.review(reviewTarget.id, {
          status: reviewStatus as CountyChallengeStatus,
          priority: reviewPriority,
          ...(reviewNotes.trim()
            ? { reviewNotes: reviewNotes.trim() }
            : {}),
          ...(resolutionSummary.trim()
            ? { resolutionSummary: resolutionSummary.trim() }
            : {}),
        })
      }

      setReviewModalOpen(false)
      setReviewTarget(null)
      setLoading(true)
      setRefreshKey((current) => current + 1)
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to save the review.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleCloseFeedback() {
    if (!closeFeedbackId) return

    setSaving(true)
    setActionError('')

    try {
      await countyFeedbackApi.close(closeFeedbackId)
      setCloseModalOpen(false)
      setCloseFeedbackId(null)
      setLoading(true)
      setRefreshKey((current) => current + 1)
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to close feedback.',
      )
    } finally {
      setSaving(false)
    }
  }

  function renderSummary() {
    return (
      <section className="county-feedback-summary">
        <article className="county-feedback-summary__card">
          <span>Total records</span>
          <strong>{summary.total}</strong>
          <p>Feedback and challenges</p>
        </article>

        <article className="county-feedback-summary__card">
          <span>Challenges</span>
          <strong>{summary.challenges}</strong>
          <p>Reported challenges</p>
        </article>

        <article className="county-feedback-summary__card">
          <span>Pending</span>
          <strong>{summary.pending}</strong>
          <p>Awaiting county review</p>
        </article>

        <article className="county-feedback-summary__card">
          <span>In progress</span>
          <strong>{summary.inProgress}</strong>
          <p>Challenges being addressed</p>
        </article>

        <article className="county-feedback-summary__card">
          <span>Resolved</span>
          <strong>{summary.resolved}</strong>
          <p>Responded or resolved records</p>
        </article>

        <article className="county-feedback-summary__card">
          <span>Critical</span>
          <strong>{summary.urgent}</strong>
          <p>Critical-priority challenges</p>
        </article>
      </section>
    )
  }

  function renderFilters() {
    const categories = Array.from(
      new Set([...feedbackCategories, ...challengeCategories]),
    )

    return (
      <div className="county-feedback-filters">
        <Search
          id="county-feedback-search"
          labelText="Search records"
          placeholder="Search subject, description or person"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <Select
          id="county-feedback-status-filter"
          labelText="Status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <SelectItem value="All" text="All statuses" />
          {Array.from(
            new Set([...feedbackStatuses, ...challengeStatuses]),
          ).map((status) => (
            <SelectItem key={status} value={status} text={formatLabel(status)} />
          ))}
        </Select>

        <Select
          id="county-feedback-type-filter"
          labelText="Record type"
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
        >
          <SelectItem value="All" text="All types" />
          <SelectItem value="Feedback" text="Feedback" />
          <SelectItem value="Challenge" text="Challenge" />
        </Select>

        <Select
          id="county-feedback-priority-filter"
          labelText="Priority"
          value={priorityFilter}
          onChange={(event) => setPriorityFilter(event.target.value)}
        >
          <SelectItem value="All" text="All priorities" />
          {challengePriorities.map((priority) => (
            <SelectItem
              key={priority}
              value={priority}
              text={formatLabel(priority)}
            />
          ))}
        </Select>

        <Select
          id="county-feedback-category-filter"
          labelText="Category"
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
        >
          <SelectItem value="All" text="All categories" />
          {categories.map((category) => (
            <SelectItem
              key={category}
              value={category}
              text={formatLabel(category)}
            />
          ))}
        </Select>
      </div>
    )
  }

  function renderRegister() {
    return (
      <>
        <header className="county-feedback__header">
          <div>
            <p className="county-feedback__eyebrow">
              COUNTY MENTOR WORKSPACE
            </p>

            <h1>{title}</h1>

            <p>
              Review feedback and monitor reported challenges across the
              mentorship programme.
            </p>
          </div>
        </header>

        {renderSummary()}

        <section className="county-feedback-register">
          <div className="county-feedback-register__heading">
            <div>
              <h2>Feedback register</h2>
              <p>
                County-scoped feedback and challenges submitted through the
                programme.
              </p>
            </div>

            <span>{filteredFeedback.length} records</span>
          </div>

          {renderFilters()}

          {feedbackError && (
            <div className="county-feedback-form__error" role="alert">
              Feedback could not be loaded: {feedbackError}
            </div>
          )}

          {challengeError && (
            <div className="county-feedback-form__error" role="alert">
              Challenges could not be loaded: {challengeError}
            </div>
          )}

          {loading ? (
            <div className="county-feedback-empty">
              <p>Loading county records...</p>
            </div>
          ) : (
            <div className="county-feedback-table-wrap">
              <table className="county-feedback-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Type / category</th>
                    <th>Submitted by</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Updated</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredFeedback.map((item) => {
                    const record = item.record
                    const subject =
                      item.type === 'Feedback'
                        ? item.record.subject
                        : item.record.title
                    const category = record.category
                    const submitter =
                      item.type === 'Feedback'
                        ? getUserName(item.record.submittedBy)
                        : getUserName(item.record.reportedBy)
                    const status = record.status
                    const updatedAt = record.updatedAt
                    const priority =
                      item.type === 'Feedback'
                        ? 'Not applicable'
                        : priorityTag(item.record.priority)

                    return (
                      <tr
                        key={`${item.type}-${record.id}`}
                        className="county-feedback-table__row"
                        onClick={() =>
                          setSelectedRecord({
                            type: item.type,
                            id: record.id,
                          })
                        }
                      >
                        <td>
                          <button
                            type="button"
                            className="county-feedback-table__subject"
                            onClick={() =>
                              setSelectedRecord({
                                type: item.type,
                                id: record.id,
                              })
                            }
                          >
                            {subject}
                          </button>
                          <small>
                            {record.description.length > 85
                              ? `${record.description.slice(0, 85)}...`
                              : record.description}
                          </small>
                        </td>

                        <td>
                          <strong>{item.type}</strong>
                          <small>{formatLabel(category)}</small>
                        </td>

                        <td>{submitter}</td>

                        <td>{priority}</td>

                        <td>{statusTag(status)}</td>

                        <td>{formatDate(updatedAt)}</td>
                      </tr>
                    )
                  })}

                  {filteredFeedback.length === 0 && (
                    <tr>
                      <td colSpan={6}>
                        <div className="county-feedback-empty">
                          <Chat size={28} />
                          <strong>
                            {feedbackError && challengeError
                              ? 'County records are unavailable'
                              : 'No matching records'}
                          </strong>
                          <p>
                            {feedbackError && challengeError
                              ? 'The county feedback and challenge services could not be reached.'
                              : 'Try changing your filters. Records will appear here when submitted.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </>
    )
  }

  function renderFeedbackDetails(record: CountyFeedbackRecord) {
    const reviewOptions = getFeedbackStatusOptions(record.status)

    return (
      <div className="county-feedback-detail">
        <div className="county-feedback-detail__top">
          <Button
            kind="ghost"
            renderIcon={ArrowLeft}
            onClick={() => setSelectedRecord(null)}
          >
            Back to register
          </Button>

          <div className="county-feedback-detail__actions">
            {reviewOptions.length > 0 && (
              <Button
                kind="secondary"
                renderIcon={Send}
                onClick={() => openFeedbackReview(record)}
              >
                {record.status === 'SUBMITTED'
                  ? 'Start review'
                  : 'Respond'}
              </Button>
            )}

            {record.status !== 'CLOSED' && (
              <Button
                renderIcon={CheckmarkFilled}
                onClick={() => openCloseFeedback(record)}
              >
                Close feedback
              </Button>
            )}
          </div>
        </div>

        <section className="county-feedback-detail__hero">
          <div>
            <div className="county-feedback-detail__tags">
              <Tag type="cool-gray">Feedback</Tag>
              <Tag type="purple">{formatLabel(record.category)}</Tag>
              {statusTag(record.status)}
            </div>

            <h1>{record.subject}</h1>
            <p>Submitted {formatDate(record.createdAt)}</p>
          </div>
        </section>

        <section className="county-feedback-detail__grid">
          <article>
            <span>Submitted by</span>
            <strong>{getUserName(record.submittedBy)}</strong>
            <small>{record.submittedBy.email}</small>
          </article>

          <article>
            <span>Cohort</span>
            <strong>{record.cohort.name}</strong>
          </article>

          <article>
            <span>Training module</span>
            <strong>{record.trainingModule.title}</strong>
          </article>

          <article>
            <span>Reviewed by</span>
            <strong>{getUserName(record.reviewedBy)}</strong>
          </article>

          <article>
            <span>Reviewed on</span>
            <strong>{formatDate(record.reviewedAt)}</strong>
          </article>

          <article>
            <span>Last updated</span>
            <strong>{formatDate(record.updatedAt)}</strong>
          </article>
        </section>

        <section className="county-feedback-detail__section">
          <h2>Feedback description</h2>
          <p className="county-feedback-detail__message">
            {record.description}
          </p>
        </section>

        <section className="county-feedback-detail__section">
          <h2>County response</h2>

          {record.response ? (
            <div className="county-feedback-response">
              <p>{record.response}</p>
              <small>
                {record.reviewedBy
                  ? `Responded by ${getUserName(record.reviewedBy)}`
                  : 'County response'}
                {record.reviewedAt
                  ? ` · ${formatDate(record.reviewedAt)}`
                  : ''}
              </small>
            </div>
          ) : (
            <div className="county-feedback-empty">
              <Chat size={28} />
              <strong>No response recorded</strong>
              <p>A county response has not yet been submitted.</p>
            </div>
          )}
        </section>

        {record.status === 'CLOSED' && (
          <section className="county-feedback-detail__resolution">
            <CheckmarkFilled size={20} />
            <div>
              <strong>Feedback closed</strong>
              <p>This feedback record has been closed.</p>
            </div>
          </section>
        )}
      </div>
    )
  }

  function renderChallengeDetails(record: CountyChallengeRecord) {
    const nextStatuses = challengeTransitions[record.status]

    return (
      <div className="county-feedback-detail">
        <div className="county-feedback-detail__top">
          <Button
            kind="ghost"
            renderIcon={ArrowLeft}
            onClick={() => setSelectedRecord(null)}
          >
            Back to register
          </Button>

          {nextStatuses.length > 0 && (
            <Button
              kind="primary"
              renderIcon={CheckmarkFilled}
              onClick={() => openChallengeReview(record)}
            >
              Review challenge
            </Button>
          )}
        </div>

        <section className="county-feedback-detail__hero">
          <div>
            <div className="county-feedback-detail__tags">
              <Tag type="cool-gray">Challenge</Tag>
              <Tag type="purple">{formatLabel(record.category)}</Tag>
              {priorityTag(record.priority)}
              {statusTag(record.status)}
            </div>

            <h1>{record.title}</h1>
            <p>Reported {formatDate(record.createdAt)}</p>
          </div>
        </section>

        <section className="county-feedback-detail__grid">
          <article>
            <span>Reported by</span>
            <strong>{getUserName(record.reportedBy)}</strong>
            <small>{record.reportedBy.email}</small>
          </article>

          <article>
            <span>Facility</span>
            <strong>{record.facility.name}</strong>
          </article>

          <article>
            <span>Cohort</span>
            <strong>{record.cohort?.name ?? 'Not linked'}</strong>
          </article>

          <article>
            <span>Training module</span>
            <strong>{record.trainingModule?.title ?? 'Not linked'}</strong>
          </article>

          <article>
            <span>Reviewed by</span>
            <strong>{getUserName(record.reviewedBy)}</strong>
          </article>

          <article>
            <span>Reviewed on</span>
            <strong>{formatDate(record.reviewedAt)}</strong>
          </article>
        </section>

        <section className="county-feedback-detail__section">
          <h2>Challenge description</h2>
          <p className="county-feedback-detail__message">
            {record.description}
          </p>
        </section>

        {record.reviewNotes && (
          <section className="county-feedback-detail__section">
            <h2>Review notes</h2>
            <p className="county-feedback-detail__message">
              {record.reviewNotes}
            </p>
          </section>
        )}

        {record.resolutionSummary && (
          <section className="county-feedback-detail__resolution">
            <CheckmarkFilled size={20} />
            <div>
              <strong>Resolution summary</strong>
              <p>{record.resolutionSummary}</p>
              <small>
                Resolved {formatDate(record.resolvedAt)}
              </small>
            </div>
          </section>
        )}

        <ChallengeActions
          key={record.id}
          challengeId={record.id}
          assignmentId={null}
          canAdd={!['RESOLVED', 'CLOSED', 'REJECTED'].includes(record.status)}
          assignees={[
            {
              id: record.reportedById,
              name: `${record.reportedBy.firstName} ${record.reportedBy.lastName} (reported it)`,
            },
          ]}
        />
      </div>
    )
  }

  function renderReviewModal() {
    const feedbackTarget = reviewTarget?.type === 'Feedback'
    const challengeTarget = reviewTarget?.type === 'Challenge'

    const currentFeedback = feedbackTarget
      ? feedbackRecords.find((record) => record.id === reviewTarget.id)
      : undefined

    const currentChallenge = challengeTarget
      ? challengeRecords.find((record) => record.id === reviewTarget.id)
      : undefined

    const statusOptions = currentFeedback
      ? getFeedbackStatusOptions(currentFeedback.status)
      : currentChallenge
        ? challengeTransitions[currentChallenge.status]
        : []

    return (
      <Modal
        open={reviewModalOpen}
        modalHeading={
          feedbackTarget ? 'Review feedback' : 'Review challenge'
        }
        primaryButtonText={saving ? 'Saving...' : 'Save review'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={saving}
        onRequestClose={closeReviewModal}
        onRequestSubmit={handleSubmitReview}
        size="md"
      >
        <div className="county-feedback-form">
          {actionError && (
            <p className="county-feedback-form__error" role="alert">
              {actionError}
            </p>
          )}

          <Select
            id="county-feedback-review-status"
            labelText="Next status"
            value={reviewStatus}
            onChange={(event) => setReviewStatus(event.target.value)}
          >
            {statusOptions.map((status) => (
              <SelectItem
                key={status}
                value={status}
                text={formatLabel(status)}
              />
            ))}
          </Select>

          {feedbackTarget && reviewStatus === 'RESPONDED' && (
            <TextArea
              id="county-feedback-review-response"
              labelText="Response *"
              placeholder="Write the county response..."
              value={reviewResponse}
              onChange={(event) => setReviewResponse(event.target.value)}
              rows={5}
            />
          )}

          {challengeTarget && (
            <>
              <Select
                id="county-challenge-review-priority"
                labelText="Priority"
                value={reviewPriority}
                onChange={(event) =>
                  setReviewPriority(
                    event.target.value as CountyChallengePriority,
                  )
                }
              >
                {challengePriorities.map((priority) => (
                  <SelectItem
                    key={priority}
                    value={priority}
                    text={formatLabel(priority)}
                  />
                ))}
              </Select>

              <TextArea
                id="county-challenge-review-notes"
                labelText="Review notes"
                placeholder="Record review observations..."
                value={reviewNotes}
                onChange={(event) => setReviewNotes(event.target.value)}
                rows={4}
              />

              {reviewStatus === 'RESOLVED' && (
                <TextArea
                  id="county-challenge-resolution-summary"
                  labelText="Resolution summary *"
                  placeholder="Describe how the challenge was resolved..."
                  value={resolutionSummary}
                  onChange={(event) =>
                    setResolutionSummary(event.target.value)
                  }
                  rows={4}
                />
              )}
            </>
          )}
        </div>
      </Modal>
    )
  }

  function renderCloseModal() {
    return (
      <Modal
        open={closeModalOpen}
        modalHeading="Close feedback"
        primaryButtonText={saving ? 'Closing...' : 'Confirm closure'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={saving}
        onRequestClose={() => {
          if (!saving) {
            setCloseModalOpen(false)
            setCloseFeedbackId(null)
            setActionError('')
          }
        }}
        onRequestSubmit={handleCloseFeedback}
        size="sm"
      >
        <div className="county-feedback-form">
          {actionError && (
            <p className="county-feedback-form__error" role="alert">
              {actionError}
            </p>
          )}

          <p>
            Are you sure you want to close this feedback record? This action
            updates its status in the county feedback register.
          </p>
        </div>
      </Modal>
    )
  }

  return (
    <div className="county-feedback">
      {selectedFeedback
        ? renderFeedbackDetails(selectedFeedback)
        : selectedChallenge
          ? renderChallengeDetails(selectedChallenge)
          : renderRegister()}

      {renderReviewModal()}
      {renderCloseModal()}
    </div>
  )
}

export default FeedbackPage
