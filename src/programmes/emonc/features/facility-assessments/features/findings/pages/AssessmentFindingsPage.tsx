
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@carbon/react'

import type {
  BackendAssessmentSection,
  MentorAssignedFacility,
  BackendFacilityAssessment,
} from '../../../data/assessment-backend.types'

import {
  createAssessmentRecommendation,
  getAssessmentFindings,
  getAssessmentRecommendations,
  markAssessmentFindingAddressed,
  updateAssessmentFinding,
  updateAssessmentRecommendationStatus,
} from '../data/findings.client'

import type {
  AssessmentFinding,
  AssessmentRecommendation,
  FindingStatus,
  RecommendationStatus,
} from '../data/findings.types'

import '../styles/findings.scss'

import FacilityTrainingNeedsPage from '../../training-needs/pages/FacilityTrainingNeedsPage'
import {
  createTrainingNeedDraft,
  type TrainingNeedDraft,
} from '../../training-needs/data/training-needs.types'

type AnswersBySection = Record<string, Record<string, unknown>>

interface AssessmentFindingsPageProps {
  assessment: BackendFacilityAssessment
  facility?: MentorAssignedFacility
  sections: BackendAssessmentSection[]
  answersBySection: AnswersBySection
  organizationAssignmentId: string
  onBack: () => void
}

type WorkspaceTab = 'findings' | 'recommendations' | 'training-needs'
type FindingSort = 'updated' | 'title' | 'section'
type StatusFilter = 'ALL' | FindingStatus
type SourceFilter = 'ALL' | 'AUTOMATIC' | 'MANUAL'

function getLocalDateKey(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatDate(value?: string | null): string {
  if (!value) return 'Not recorded'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function getAnswerText(answer: unknown): string {
  if (answer === null || answer === undefined || answer === '') {
    return 'No saved response was recorded for this item.'
  }

  if (typeof answer === 'boolean') {
    return answer ? 'Yes' : 'No'
  }

  if (typeof answer === 'string' || typeof answer === 'number') {
    return String(answer)
  }

  if (Array.isArray(answer)) {
    return answer.map(getAnswerText).join(', ')
  }

  if (typeof answer === 'object') {
    return Object.entries(answer as Record<string, unknown>)
      .map(([key, value]) => `${key}: ${getAnswerText(value)}`)
      .join('\n')
  }

  return String(answer)
}

function getSectionTitle(
  finding: AssessmentFinding,
  sections: BackendAssessmentSection[],
): string {
  if (finding.section?.title) return finding.section.title

  return (
    sections.find((section) => section.id === finding.sectionId)?.title ??
    'Not linked to a questionnaire section'
  )
}

function getQuestionText(finding: AssessmentFinding): string {
  return finding.question?.question ?? 'Not linked to a questionnaire item.'
}

function getStatusLabel(status: FindingStatus): string {
  return status === 'ADDRESSED' ? 'Addressed' : 'Open'
}

function getRecommendationStatusLabel(
  status: RecommendationStatus,
): string {
  switch (status) {
    case 'IN_PROGRESS':
      return 'In progress'
    case 'COMPLETED':
      return 'Completed'
    default:
      return 'Pending'
  }
}

export default function AssessmentFindingsPage({
  assessment,
  facility,
  sections,
  answersBySection,
  organizationAssignmentId,
  onBack,
}: AssessmentFindingsPageProps) {
  const today = getLocalDateKey()

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('findings')

  const [findings, setFindings] = useState<AssessmentFinding[]>([])
  const [recommendations, setRecommendations] = useState<
    AssessmentRecommendation[]
  >([])

  const [trainingNeedDraftOverrides, setTrainingNeedDraftOverrides] =
    useState<Record<string, TrainingNeedDraft>>({})

  const trainingNeedDrafts = useMemo(
    () =>
      Object.fromEntries(
        recommendations.map((recommendation) => [
          recommendation.id,
          trainingNeedDraftOverrides[recommendation.id] ??
            createTrainingNeedDraft(recommendation),
        ]),
      ),
    [recommendations, trainingNeedDraftOverrides],
  )

  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(
    null,
  )

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('ALL')
  const [sectionFilter, setSectionFilter] = useState('ALL')
  const [sortBy, setSortBy] = useState<FindingSort>('updated')

  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(
    () => new Set(),
  )

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [editingFinding, setEditingFinding] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')

  const [recommendationTitle, setRecommendationTitle] = useState('')
  const [recommendationDescription, setRecommendationDescription] =
    useState('')
  const [recommendationPriority, setRecommendationPriority] = useState<
    'LOW' | 'MEDIUM' | 'HIGH'
  >('MEDIUM')
  const [recommendationTargetDate, setRecommendationTargetDate] = useState('')
  const [recommendationFormOpen, setRecommendationFormOpen] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadWorkspace() {
      try {
        await Promise.resolve()

        if (cancelled) return

        setLoading(true)
        setFindings([])
        setRecommendations([])
        setSelectedFindingId(null)
        setTrainingNeedDraftOverrides({})
        setEditingFinding(false)
        setRecommendationFormOpen(false)
        setError('')

        if (!organizationAssignmentId?.trim()) {
          throw new Error(
            'An active EmONC Mentor facility assignment is required.',
          )
        }

        if (
          assessment.status !== 'SUBMITTED' &&
          assessment.status !== 'COMPLETED'
        ) {
          throw new Error(
            'Findings are available after the facility assessment has been submitted.',
          )
        }

        const [findingRecords, recommendationRecords] = await Promise.all([
          getAssessmentFindings(assessment.id, organizationAssignmentId),
          getAssessmentRecommendations(assessment.id, organizationAssignmentId),
        ])

        if (cancelled) return

        setFindings(findingRecords)
        setRecommendations(recommendationRecords)
        setSelectedFindingId(findingRecords[0]?.id ?? null)
      } catch (loadError) {
        if (cancelled) return

        setFindings([])
        setRecommendations([])
        setSelectedFindingId(null)
        setTrainingNeedDraftOverrides({})
        setEditingFinding(false)
        setRecommendationFormOpen(false)

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load facility findings.',
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadWorkspace()

    return () => {
      cancelled = true
    }
  }, [assessment.id, assessment.status, organizationAssignmentId])

  const selectedFinding =
    findings.find((finding) => finding.id === selectedFindingId) ?? null

  const openCount = findings.filter(
    (finding) => finding.status === 'OPEN',
  ).length

  const addressedCount = findings.length - openCount

  const sectionCount = new Set(
    findings
      .map((finding) => finding.sectionId)
      .filter((sectionId): sectionId is string => Boolean(sectionId)),
  ).size

  const filteredFindings = useMemo(() => {
    const query = search.trim().toLowerCase()

    return findings
      .filter((finding) => {
        const matchesSearch =
          !query ||
          [
            finding.title,
            finding.description,
            finding.question?.code,
            finding.question?.question,
            finding.section?.title,
            finding.section?.code,
          ]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(query))

        const matchesStatus =
          statusFilter === 'ALL' || finding.status === statusFilter

        const matchesSource =
          sourceFilter === 'ALL' || finding.source === sourceFilter

        const matchesSection =
          sectionFilter === 'ALL' || finding.sectionId === sectionFilter

        return (
          matchesSearch &&
          matchesStatus &&
          matchesSource &&
          matchesSection
        )
      })
      .sort((a, b) => {
        if (sortBy === 'title') {
          return a.title.localeCompare(b.title)
        }

        if (sortBy === 'section') {
          return getSectionTitle(a, sections).localeCompare(
            getSectionTitle(b, sections),
          )
        }

        return (
          new Date(b.updatedAt).getTime() -
          new Date(a.updatedAt).getTime()
        )
      })
  }, [
    findings,
    search,
    statusFilter,
    sourceFilter,
    sectionFilter,
    sortBy,
    sections,
  ])

  const groupedFindings = useMemo(() => {
    const groups = new Map<string, AssessmentFinding[]>()

    filteredFindings.forEach((finding) => {
      const key = finding.sectionId ?? 'unlinked'

      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)?.push(finding)
    })

    return [...groups.entries()].sort(([a], [b]) => {
      if (a === 'unlinked') return 1
      if (b === 'unlinked') return -1

      const sectionA = sections.find((section) => section.id === a)
      const sectionB = sections.find((section) => section.id === b)

      return (sectionA?.order ?? 999) - (sectionB?.order ?? 999)
    })
  }, [filteredFindings, sections])

  function beginEditFinding(finding: AssessmentFinding) {
    setEditTitle(finding.title)
    setEditDescription(finding.description)
    setEditingFinding(true)
  }

  async function saveFindingEdit() {
    if (!selectedFinding) return

    setSaving(true)
    setError('')

    try {
      const updated = await updateAssessmentFinding(
        selectedFinding.id,
        {
          title: editTitle.trim(),
          description: editDescription.trim(),
        },
        organizationAssignmentId,
      )

      setFindings((current) =>
        current.map((finding) =>
          finding.id === updated.id ? updated : finding,
        ),
      )

      setEditingFinding(false)
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Unable to update this finding.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function addressFinding() {
    if (!selectedFinding || selectedFinding.status === 'ADDRESSED') return

    const confirmed = window.confirm(
      'Mark this finding as addressed? This records the finding status only; related recommendations remain separate.',
    )

    if (!confirmed) return

    setSaving(true)
    setError('')

    try {
      const updated = await markAssessmentFindingAddressed(
        selectedFinding.id,
        organizationAssignmentId,
      )

      setFindings((current) =>
        current.map((finding) =>
          finding.id === updated.id ? updated : finding,
        ),
      )

      setEditingFinding(false)
    } catch (addressError) {
      setError(
        addressError instanceof Error
          ? addressError.message
          : 'Unable to update the finding status.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function createRecommendation() {
    if (!selectedFinding) return

    if (!recommendationTitle.trim() || !recommendationDescription.trim()) {
      setError('Enter a recommendation title and description.')
      return
    }

    if (recommendationTargetDate && recommendationTargetDate < today) {
      setError('The recommendation target date cannot be in the past.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const created = await createAssessmentRecommendation(
        {
          findingId: selectedFinding.id,
          title: recommendationTitle.trim(),
          description: recommendationDescription.trim(),
          priority: recommendationPriority,
          ...(recommendationTargetDate
            ? { targetDate: recommendationTargetDate }
            : {}),
        },
        organizationAssignmentId,
      )

      setRecommendations((current) => [...current, created])
      setRecommendationTitle('')
      setRecommendationDescription('')
      setRecommendationPriority('MEDIUM')
      setRecommendationTargetDate('')
      setRecommendationFormOpen(false)
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : 'Unable to create the recommendation.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function changeRecommendationStatus(
    recommendationId: string,
    status: RecommendationStatus,
  ) {
    setSaving(true)
    setError('')

    try {
      const updated = await updateAssessmentRecommendationStatus(
        recommendationId,
        status,
        organizationAssignmentId,
      )

      setRecommendations((current) =>
        current.map((recommendation) =>
          recommendation.id === updated.id ? updated : recommendation,
        ),
      )
    } catch (statusError) {
      setError(
        statusError instanceof Error
          ? statusError.message
          : 'Unable to update recommendation status.',
      )
    } finally {
      setSaving(false)
    }
  }

  function toggleSection(sectionId: string) {
    setCollapsedSections((current) => {
      const next = new Set(current)

      if (next.has(sectionId)) next.delete(sectionId)
      else next.add(sectionId)

      return next
    })
  }

  const selectedResponse =
    selectedFinding?.sectionId && selectedFinding.questionId
      ? answersBySection[selectedFinding.sectionId]?.[
          selectedFinding.questionId
        ]
      : undefined

  const selectedRecommendations = selectedFinding
    ? recommendations.filter(
        (recommendation) =>
          recommendation.findingId === selectedFinding.id,
      )
    : []

  return (
    <main className="emonc-findings">
      <div className="emonc-findings__topbar">
        <Button kind="ghost" onClick={onBack}>
          Back to assessment
        </Button>

        <span className="emonc-findings__assessment-status">
          {assessment.status === 'COMPLETED'
            ? 'Completed'
            : assessment.status === 'SUBMITTED'
              ? 'Submitted'
              : 'Draft'}
        </span>
      </div>

      <header className="emonc-findings__header">
        <div>
          <p className="emonc-findings__breadcrumb">
            FACILITY ASSESSMENTS / ASSESSMENT DETAILS / FINDINGS
          </p>

          <h1>Findings</h1>

          <p>
            {facility?.name ?? 'Facility'}
            {' · '}
            {formatDate(assessment.submittedAt ?? assessment.startedAt)}
            {' · '}
            Assessment {assessment.id}
          </p>
        </div>

        <div className="emonc-findings__score">
          <span>Assessment score</span>
          <strong>
            {assessment.overallScore === null
              ? 'Not scored'
              : `${assessment.overallScore}%`}
          </strong>
        </div>
      </header>

      <section
        className="emonc-findings__summary"
        aria-label="Findings summary"
      >
        <article>
          <span>Total findings</span>
          <strong>{findings.length}</strong>
          <small>Recorded in this assessment</small>
        </article>

        <article>
          <span>Open</span>
          <strong>{openCount}</strong>
          <small>Awaiting action</small>
        </article>

        <article>
          <span>Addressed</span>
          <strong>{addressedCount}</strong>
          <small>Marked addressed</small>
        </article>

        <article>
          <span>Sections</span>
          <strong>{sectionCount}</strong>
          <small>With linked findings</small>
        </article>
      </section>

      <nav
        className="emonc-findings__tabs"
        aria-label="Assessment workspace"
      >
        <button
          type="button"
          className={activeTab === 'findings' ? 'is-active' : ''}
          onClick={() => setActiveTab('findings')}
        >
          Findings <span>{findings.length}</span>
        </button>

        <button
          type="button"
          className={activeTab === 'recommendations' ? 'is-active' : ''}
          onClick={() => setActiveTab('recommendations')}
        >
          Recommendations <span>{recommendations.length}</span>
        </button>

        <button
          type="button"
          className={activeTab === 'training-needs' ? 'is-active' : ''}
          onClick={() => setActiveTab('training-needs')}
        >
          Training needs
        </button>
      </nav>

      {error && (
        <p className="emonc-findings__error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="emonc-findings__empty">
          Loading findings...
        </div>
      ) : error ? (
        <div className="emonc-findings__empty">
          <strong>Unable to display this assessment's findings.</strong>
          <p>Check the assignment and assessment access, then try again.</p>
        </div>
      ) : activeTab === 'findings' ? (
        <div className="emonc-findings__layout">
          <section className="emonc-findings__register">
            <div className="emonc-findings__register-heading">
              <div>
                <h2>Findings register</h2>
                <p>
                  Review gaps identified during this facility assessment.
                </p>
              </div>

              <span>{filteredFindings.length} shown</span>
            </div>

            <div className="emonc-findings__filters">
              <label className="emonc-findings__search">
                <span>Search findings</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Title, question code or description"
                />
              </label>

              <label>
                Status
                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as StatusFilter)
                  }
                >
                  <option value="ALL">All statuses</option>
                  <option value="OPEN">Open</option>
                  <option value="ADDRESSED">Addressed</option>
                </select>
              </label>

              <label>
                Source
                <select
                  value={sourceFilter}
                  onChange={(event) =>
                    setSourceFilter(event.target.value as SourceFilter)
                  }
                >
                  <option value="ALL">All sources</option>
                  <option value="AUTOMATIC">Automatic</option>
                  <option value="MANUAL">Manual</option>
                </select>
              </label>

              <label>
                Section
                <select
                  value={sectionFilter}
                  onChange={(event) => setSectionFilter(event.target.value)}
                >
                  <option value="ALL">All sections</option>

                  {sections.map((section) => (
                    <option value={section.id} key={section.id}>
                      {section.title}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Sort by
                <select
                  value={sortBy}
                  onChange={(event) =>
                    setSortBy(event.target.value as FindingSort)
                  }
                >
                  <option value="updated">Recently updated</option>
                  <option value="title">Title</option>
                  <option value="section">Section</option>
                </select>
              </label>
            </div>

            {groupedFindings.length === 0 ? (
              <div className="emonc-findings__empty">
                <strong>No findings match these filters.</strong>
                <p>Try changing the search or filter selections.</p>
              </div>
            ) : (
              <div className="emonc-findings__groups">
                {groupedFindings.map(([sectionId, group]) => {
                  const section = sections.find(
                    (item) => item.id === sectionId,
                  )

                  const collapsed = collapsedSections.has(sectionId)

                  const heading =
                    section?.title ??
                    (sectionId === 'unlinked'
                      ? 'Not linked to a questionnaire section'
                      : 'Assessment section')

                  return (
                    <section
                      className="emonc-findings__group"
                      key={sectionId}
                    >
                      <button
                        type="button"
                        className="emonc-findings__group-heading"
                        onClick={() => toggleSection(sectionId)}
                        aria-expanded={!collapsed}
                      >
                        <span>
                          <strong>{heading}</strong>
                          {section?.code && <small>{section.code}</small>}
                        </span>

                        <span>
                          {group.length}{' '}
                          {group.length === 1 ? 'finding' : 'findings'}
                          {' · '}
                          {collapsed ? 'Expand' : 'Collapse'}
                        </span>
                      </button>

                      {!collapsed && (
                        <div className="emonc-findings__items">
                          {group.map((finding) => (
                            <button
                              type="button"
                              key={finding.id}
                              className={`emonc-findings__item ${
                                selectedFindingId === finding.id
                                  ? 'is-selected'
                                  : ''
                              }`}
                              onClick={() => {
                                setSelectedFindingId(finding.id)
                                setEditingFinding(false)
                              }}
                            >
                              <span className="emonc-findings__item-main">
                                <strong>
                                  {finding.question?.code ?? finding.title}
                                </strong>

                                <small>
                                  {finding.source === 'AUTOMATIC'
                                    ? 'Automatic finding'
                                    : 'Manually recorded'}
                                  {' · '}
                                  {finding.title}
                                </small>

                                <span>
                                  {finding.question?.question?.trim() ||
                                    finding.description}
                                </span>
                              </span>

                              <span
                                className={`emonc-findings__status emonc-findings__status--${finding.status.toLowerCase()}`}
                              >
                                {getStatusLabel(finding.status)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </section>
                  )
                })}
              </div>
            )}
          </section>

          <aside className="emonc-findings__detail">
            {!selectedFinding ? (
              <div className="emonc-findings__empty">
                <strong>Select a finding</strong>
                <p>
                  Choose a finding from the register to review its details.
                </p>
              </div>
            ) : (
              <>
                <div className="emonc-findings__detail-heading">
                  <div>
                    <span>FINDING DETAILS</span>
                    <h2>{selectedFinding.title}</h2>
                  </div>

                  <span
                    className={`emonc-findings__status emonc-findings__status--${selectedFinding.status.toLowerCase()}`}
                  >
                    {getStatusLabel(selectedFinding.status)}
                  </span>
                </div>

                {editingFinding ? (
                  <div className="emonc-findings__edit-form">
                    <label>
                      Finding title
                      <input
                        value={editTitle}
                        onChange={(event) => setEditTitle(event.target.value)}
                        maxLength={255}
                      />
                    </label>

                    <label>
                      Description
                      <textarea
                        rows={5}
                        value={editDescription}
                        onChange={(event) =>
                          setEditDescription(event.target.value)
                        }
                      />
                    </label>

                    <div className="emonc-findings__actions">
                      <Button
                        kind="secondary"
                        disabled={saving}
                        onClick={() => setEditingFinding(false)}
                      >
                        Cancel
                      </Button>

                      <Button
                        disabled={
                          saving ||
                          !editTitle.trim() ||
                          !editDescription.trim()
                        }
                        onClick={() => void saveFindingEdit()}
                      >
                        {saving ? 'Saving...' : 'Save changes'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="emonc-findings__detail-block">
                      <span>DESCRIPTION</span>
                      <p>{selectedFinding.description}</p>
                    </div>

                    <div className="emonc-findings__detail-meta">
                      <div>
                        <span>Source</span>
                        <strong>
                          {selectedFinding.source === 'AUTOMATIC'
                            ? 'Automatic'
                            : 'Manual'}
                        </strong>
                      </div>

                      <div>
                        <span>Section</span>
                        <strong>
                          {getSectionTitle(selectedFinding, sections)}
                        </strong>
                      </div>

                      <div>
                        <span>Question</span>
                        <strong>
                          {selectedFinding.question?.code ?? 'Not linked'}
                        </strong>
                      </div>
                    </div>

                    <div className="emonc-findings__detail-block">
                      <span>ORIGINAL QUESTION</span>
                      <p>{getQuestionText(selectedFinding)}</p>
                    </div>

                    <div className="emonc-findings__response">
                      <span>MENTOR'S SUBMITTED RESPONSE</span>
                      <p>
                        {selectedFinding.sectionId &&
                        selectedFinding.questionId
                          ? getAnswerText(selectedResponse)
                          : 'Not linked to a questionnaire item.'}
                      </p>
                      <small>
                        Read-only · Original assessment response
                      </small>
                    </div>

                    <div className="emonc-findings__detail-block">
                      <span>RECOMMENDATIONS</span>

                      {selectedRecommendations.length === 0 ? (
                        <p>
                          No recommendations have been recorded for this
                          finding.
                        </p>
                      ) : (
                        <ul className="emonc-findings__recommendation-links">
                          {selectedRecommendations.map((recommendation) => (
                            <li key={recommendation.id}>
                              {recommendation.title}
                              <small>
                                {getRecommendationStatusLabel(
                                  recommendation.status,
                                )}
                              </small>
                            </li>
                          ))}
                        </ul>
                      )}

                      <Button
                        kind="ghost"
                        size="sm"
                        onClick={() => {
                          setActiveTab('recommendations')
                          setRecommendationFormOpen(true)
                        }}
                      >
                        Add recommendation
                      </Button>
                    </div>

                    <div className="emonc-findings__actions">
                      <Button
                        kind="secondary"
                        disabled={saving}
                        onClick={() => beginEditFinding(selectedFinding)}
                      >
                        Edit finding
                      </Button>

                      {selectedFinding.status === 'OPEN' && (
                        <Button
                          disabled={saving}
                          onClick={() => void addressFinding()}
                        >
                          Mark addressed
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </aside>
        </div>
      ) : activeTab === 'recommendations' ? (
        <section className="emonc-findings__recommendations">
          <div className="emonc-findings__register-heading">
            <div>
              <h2>Recommendations</h2>
              <p>
                Actions recorded against findings. Completing a recommendation
                does not automatically address its finding.
              </p>
            </div>

            <Button
              disabled={!selectedFinding}
              onClick={() =>
                setRecommendationFormOpen((open) => !open)
              }
            >
              {recommendationFormOpen ? 'Close form' : 'Add recommendation'}
            </Button>
          </div>

          {!selectedFinding && (
            <p className="emonc-findings__notice">
              Select a finding in the Findings tab before adding a
              recommendation.
            </p>
          )}

          {recommendationFormOpen && selectedFinding && (
            <div className="emonc-findings__recommendation-form">
              <p>
                Linked finding: <strong>{selectedFinding.title}</strong>
              </p>

              <label>
                Recommendation title
                <input
                  value={recommendationTitle}
                  onChange={(event) =>
                    setRecommendationTitle(event.target.value)
                  }
                  maxLength={255}
                />
              </label>

              <label>
                Description
                <textarea
                  rows={4}
                  value={recommendationDescription}
                  onChange={(event) =>
                    setRecommendationDescription(event.target.value)
                  }
                />
              </label>

              <div className="emonc-findings__recommendation-fields">
                <label>
                  Priority
                  <select
                    value={recommendationPriority}
                    onChange={(event) =>
                      setRecommendationPriority(
                        event.target.value as 'LOW' | 'MEDIUM' | 'HIGH',
                      )
                    }
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                </label>

                <label>
                  Target date (optional)
                  <input
                    type="date"
                    value={recommendationTargetDate}
                    min={today}
                    onChange={(event) =>
                      setRecommendationTargetDate(event.target.value)
                    }
                  />
                </label>
              </div>

              <div className="emonc-findings__actions">
                <Button
                  kind="secondary"
                  disabled={saving}
                  onClick={() => setRecommendationFormOpen(false)}
                >
                  Cancel
                </Button>

                <Button
                  disabled={
                    saving ||
                    !recommendationTitle.trim() ||
                    !recommendationDescription.trim()
                  }
                  onClick={() => void createRecommendation()}
                >
                  {saving ? 'Saving...' : 'Save recommendation'}
                </Button>
              </div>
            </div>
          )}

          {recommendations.length === 0 ? (
            <div className="emonc-findings__empty">
              <strong>No recommendations recorded yet.</strong>
              <p>Recommendations can be added to an open finding.</p>
            </div>
          ) : (
            <div className="emonc-findings__recommendation-list">
              {recommendations.map((recommendation) => {
                const linkedFinding = findings.find(
                  (finding) => finding.id === recommendation.findingId,
                )

                return (
                  <article
                    className="emonc-findings__recommendation"
                    key={recommendation.id}
                  >
                    <div>
                      <span className="emonc-findings__recommendation-kicker">
                        LINKED FINDING
                      </span>

                      <p>
                        {linkedFinding?.title ?? 'Finding unavailable'}
                      </p>

                      <h3>{recommendation.title}</h3>
                      <p>{recommendation.description}</p>

                      <div className="emonc-findings__recommendation-meta">
                        <span>
                          Priority: {recommendation.priority}
                        </span>
                        <span>
                          Target: {formatDate(recommendation.targetDate)}
                        </span>
                      </div>
                    </div>

                    <label>
                      Status
                      <select
                        value={recommendation.status}
                        disabled={saving}
                        onChange={(event) =>
                          void changeRecommendationStatus(
                            recommendation.id,
                            event.target.value as RecommendationStatus,
                          )
                        }
                      >
                        <option value="PENDING">Pending</option>
                        <option value="IN_PROGRESS">In progress</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                    </label>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      ) : null}

      <div hidden={loading || activeTab !== 'training-needs' || Boolean(error)}>
        <FacilityTrainingNeedsPage
          facilityId={assessment.facilityId}
          facilityName={facility?.name ?? 'Facility'}
          assessmentId={assessment.id}
          recommendations={recommendations}
          findings={findings}
          drafts={trainingNeedDrafts}
          onDraftChange={(recommendationId, draft) =>
            setTrainingNeedDraftOverrides((current) => ({
              ...current,
              [recommendationId]: draft,
            }))
          }
        />
      </div>
    </main>
  )
}
