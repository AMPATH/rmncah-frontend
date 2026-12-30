
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, InlineNotification, Tag } from '@carbon/react'
import { Add, Checkmark, CheckmarkOutline, Edit } from '@carbon/icons-react'

import type {
  BackendAssessmentSection,
  MentorAssignedFacility,
  BackendFacilityAssessment,
} from '../../../data/assessment-backend.types'

import { describeAnswer, findGaps } from '../../../data/assessment-gaps'
import type { AnswersBySection, AssessmentGap } from '../../../data/assessment-gaps'

import ConfirmDialog from '../../../../mentor/components/cohorts/ConfirmDialog'
import AddFindingModal from '../components/AddFindingModal'
import type { FindingDraft } from '../components/AddFindingModal'
import IdentifiedGaps from '../components/IdentifiedGaps'

import {
  createAssessmentFinding,
  createAssessmentRecommendation,
  getAssessmentFindings,
  getAssessmentRecommendations,
  markAssessmentFindingAddressed,
  updateAssessmentFinding,
  updateAssessmentRecommendation,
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

const EMPTY_FINDING: FindingDraft = {
  sectionId: '',
  questionId: '',
  title: '',
  description: '',
}

interface AssessmentFindingsPageProps {
  assessment: BackendFacilityAssessment
  facility?: MentorAssignedFacility
  sections: BackendAssessmentSection[]
  answersBySection: AnswersBySection
  organizationAssignmentId: string
  // True when the mentor arrives here by submitting the assessment.
  justSubmitted?: boolean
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
  justSubmitted = false,
  onBack,
}: AssessmentFindingsPageProps) {
  const today = getLocalDateKey()
  const pageRef = useRef<HTMLElement>(null)

  // The submit button is at the end of a long form, so start at the top.
  useEffect(() => {
    pageRef.current?.scrollIntoView?.({ block: 'start' })
  }, [])

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('findings')

  const [findings, setFindings] = useState<AssessmentFinding[]>([])
  const [recommendations, setRecommendations] = useState<
    AssessmentRecommendation[]
  >([])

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
  // Only a failed load hides the page; a failed action keeps it in view.
  const [loadFailed, setLoadFailed] = useState(false)

  const [confirmingAddressed, setConfirmingAddressed] = useState(false)
  const detailRef = useRef<HTMLElement>(null)

  const [newFinding, setNewFinding] = useState<FindingDraft | null>(null)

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
  // The recommendation being edited; null when adding a new one.
  const [editedRecommendation, setEditedRecommendation] =
    useState<AssessmentRecommendation | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadWorkspace() {
      try {
        await Promise.resolve()

        if (cancelled) return

        setLoading(true)
        setLoadFailed(false)
        setNewFinding(null)
        setEditedRecommendation(null)
        setFindings([])
        setRecommendations([])
        setSelectedFindingId(null)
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
        setEditingFinding(false)
        setRecommendationFormOpen(false)
        setLoadFailed(true)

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

  const gapSections = useMemo(
    () =>
      findGaps(
        sections,
        answersBySection,
        new Set(
          findings.flatMap((finding) => finding.questionId ?? []),
        ),
      ),
    [sections, answersBySection, findings],
  )

  function beginAddGap(sectionId: string, gap: AssessmentGap) {
    setNewFinding({
      sectionId,
      questionId: gap.questionId,
      title: `${gap.code}: ${gap.question}`.slice(0, 255),
      description: [gap.question, ...gap.details].join('\n'),
    })
  }

  async function saveNewFinding(draft: FindingDraft) {
    const created = await createAssessmentFinding(
      {
        facilityAssessmentId: assessment.id,
        title: draft.title,
        description: draft.description,
        ...(draft.sectionId ? { sectionId: draft.sectionId } : {}),
        ...(draft.questionId ? { questionId: draft.questionId } : {}),
      },
      organizationAssignmentId,
    )

    // The backend returns the new finding without its section and question.
    const section = sections.find((item) => item.id === draft.sectionId)
    const question = section?.questions.find(
      (item) => item.id === draft.questionId,
    )

    setFindings((current) => [...current, { ...created, section, question }])
    setSelectedFindingId(created.id)
    setEditingFinding(false)
    setNewFinding(null)
  }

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

    setConfirmingAddressed(false)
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

  function openRecommendationForm(
    recommendation: AssessmentRecommendation | null,
  ) {
    setEditedRecommendation(recommendation)
    setRecommendationTitle(recommendation?.title ?? '')
    setRecommendationDescription(recommendation?.description ?? '')
    setRecommendationPriority(recommendation?.priority ?? 'MEDIUM')
    setRecommendationTargetDate(recommendation?.targetDate?.slice(0, 10) ?? '')
    setRecommendationFormOpen(true)
    setError('')
  }

  function closeRecommendationForm() {
    setRecommendationFormOpen(false)
    setEditedRecommendation(null)
  }

  async function saveRecommendation() {
    if (!editedRecommendation && !selectedFinding) return

    // A date that has since passed can stay, but a new one must be ahead.
    const dateChanged =
      recommendationTargetDate !==
      (editedRecommendation?.targetDate?.slice(0, 10) ?? '')

    if (
      dateChanged &&
      recommendationTargetDate &&
      recommendationTargetDate < today
    ) {
      setError('The recommendation target date cannot be in the past.')
      return
    }

    setSaving(true)
    setError('')

    const details = {
      title: recommendationTitle.trim(),
      description: recommendationDescription.trim(),
      priority: recommendationPriority,
    }

    try {
      if (editedRecommendation) {
        const updated = await updateAssessmentRecommendation(
          editedRecommendation.id,
          {
            ...details,
            ...(dateChanged
              ? { targetDate: recommendationTargetDate || null }
              : {}),
          },
          organizationAssignmentId,
        )

        setRecommendations((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        )
      } else if (selectedFinding) {
        const created = await createAssessmentRecommendation(
          {
            findingId: selectedFinding.id,
            ...details,
            ...(recommendationTargetDate
              ? { targetDate: recommendationTargetDate }
              : {}),
          },
          organizationAssignmentId,
        )

        setRecommendations((current) => [...current, created])
      }

      closeRecommendationForm()
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Unable to save the recommendation.',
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

  function selectFinding(findingId: string) {
    setSelectedFindingId(findingId)
    setEditingFinding(false)

    // On small screens the details are below the register, out of sight.
    if (window.matchMedia?.('(max-width: 1100px)').matches) {
      detailRef.current?.scrollIntoView({ block: 'start' })
    }
  }

  const selectedQuestion = sections
    .flatMap((section) => section.questions)
    .find((question) => question.id === selectedFinding?.questionId)

  const gapCount = gapSections.reduce(
    (total, section) => total + section.gaps.length,
    0,
  )

  const selectedResponse =
    selectedFinding?.sectionId && selectedFinding.questionId
      ? answersBySection[selectedFinding.sectionId]?.[
          selectedFinding.questionId
        ]
      : undefined

  const formFinding = editedRecommendation
    ? findings.find((item) => item.id === editedRecommendation.findingId)
    : selectedFinding

  const selectedRecommendations = selectedFinding
    ? recommendations.filter(
        (recommendation) =>
          recommendation.findingId === selectedFinding.id,
      )
    : []

  return (
    <main className="emonc-findings" ref={pageRef}>
      <div className="emonc-findings__topbar">
        <Button kind="ghost" onClick={onBack}>
          Back to assessment
        </Button>

        <Tag type="green">
          {assessment.status === 'COMPLETED' ? 'Completed' : 'Submitted'}
        </Tag>
      </div>

      {justSubmitted && (
        <InlineNotification
          className="emonc-findings__submitted"
          kind="success"
          lowContrast
          title="Assessment submitted."
          subtitle="Next: review the gaps below and add the ones that matter as findings, then add recommendations and training needs."
        />
      )}

      <header className="emonc-findings__header">
        <div>
          <p className="emonc-findings__breadcrumb">
            FACILITY ASSESSMENTS / ASSESSMENT DETAILS / FINDINGS
          </p>

          <h1>Findings</h1>

          <p>
            {facility?.name ?? 'Facility'}
            {' · '}
            Submitted {formatDate(assessment.submittedAt)}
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
          <span>Gaps to review</span>
          <strong>{loading || loadFailed ? '—' : gapCount}</strong>
          <small>Not yet added as findings</small>
        </article>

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
      ) : loadFailed ? (
        <div className="emonc-findings__empty">
          <strong>Unable to display this assessment's findings.</strong>
          <p>Check the assignment and assessment access, then try again.</p>
        </div>
      ) : activeTab === 'findings' ? (
        <>
          <IdentifiedGaps
            sections={gapSections}
            onAddGap={beginAddGap}
            onAddOther={() => setNewFinding(EMPTY_FINDING)}
          />

          {newFinding && (
            <AddFindingModal
              initial={newFinding}
              sections={sections}
              onSave={saveNewFinding}
              onClose={() => setNewFinding(null)}
            />
          )}

          <div className="emonc-findings__layout">
            <section className="emonc-findings__register">
              <div className="emonc-findings__register-heading">
                <div>
                  <h2>Findings register</h2>
                  <p>
                    Findings recorded for this facility assessment.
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
                    <option value="AUTOMATIC">System identified</option>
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
                  <strong>
                    {findings.length === 0
                      ? 'No findings recorded yet.'
                      : 'No findings match these filters.'}
                  </strong>
                  <p>
                    {findings.length === 0
                      ? 'Add findings from the gaps above, or add your own.'
                      : 'Try changing the search or filter selections.'}
                  </p>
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
                                  selectFinding(finding.id)
                                }}
                              >
                                <span className="emonc-findings__item-main">
                                  <strong>
                                    {finding.question?.code ?? finding.title}
                                  </strong>

                                  <small>
                                    {finding.source === 'AUTOMATIC'
                                      ? 'System identified'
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

            <aside className="emonc-findings__detail" ref={detailRef}>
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

                  {!editingFinding && (
                    <div className="emonc-findings__main-actions">
                      {selectedFinding.status === 'OPEN' ? (
                        <>
                          <Button
                            size="md"
                            renderIcon={Add}
                            onClick={() => {
                              setActiveTab('recommendations')
                              openRecommendationForm(null)
                            }}
                          >
                            Add recommendation
                          </Button>
                          <Button
                            kind="tertiary"
                            size="md"
                            renderIcon={Checkmark}
                            disabled={saving}
                            onClick={() => setConfirmingAddressed(true)}
                          >
                            Mark addressed
                          </Button>
                        </>
                      ) : (
                        <p>
                          This finding is addressed, so no more recommendations
                          can be added.
                        </p>
                      )}
                      <Button
                        kind="ghost"
                        size="md"
                        renderIcon={Edit}
                        disabled={saving}
                        onClick={() => beginEditFinding(selectedFinding)}
                      >
                        Edit finding
                      </Button>
                    </div>
                  )}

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
                              ? 'System identified'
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
                            ? describeAnswer(selectedQuestion, selectedResponse)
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
                      </div>
                    </>
                  )}
                </>
              )}
            </aside>
          </div>

          {selectedFinding && confirmingAddressed && (
            <ConfirmDialog
              title="Mark this finding as addressed?"
              action="Mark addressed"
              icon={CheckmarkOutline}
              onClose={() => setConfirmingAddressed(false)}
              onConfirm={addressFinding}
            >
              <p>
                Do this once the problem has been dealt with. It cannot be
                undone, and no more recommendations can be added to this
                finding.
                {selectedRecommendations.length === 0 &&
                  ' It does not have a recommendation yet.'}
              </p>
            </ConfirmDialog>
          )}
        </>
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
              renderIcon={recommendationFormOpen ? undefined : Add}
              disabled={
                !recommendationFormOpen && selectedFinding?.status !== 'OPEN'
              }
              onClick={() =>
                recommendationFormOpen
                  ? closeRecommendationForm()
                  : openRecommendationForm(null)
              }
            >
              {recommendationFormOpen ? 'Close form' : 'Add recommendation'}
            </Button>
          </div>

          {selectedFinding?.status !== 'OPEN' && (
            <p className="emonc-findings__notice">
              Select an open finding in the Findings tab to add a
              recommendation.
            </p>
          )}

          {recommendationFormOpen && formFinding && (
            <div className="emonc-findings__recommendation-form">
              <p>
                Linked finding: <strong>{formFinding.title}</strong>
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
                  onClick={closeRecommendationForm}
                >
                  Cancel
                </Button>

                <Button
                  disabled={
                    saving ||
                    !recommendationTitle.trim() ||
                    !recommendationDescription.trim()
                  }
                  onClick={() => void saveRecommendation()}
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

                      <Button
                        kind="ghost"
                        size="sm"
                        disabled={saving}
                        aria-label={`Edit recommendation: ${recommendation.title}`}
                        onClick={() => openRecommendationForm(recommendation)}
                      >
                        Edit
                      </Button>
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

      {!loading && !loadFailed && activeTab === 'training-needs' ? (
        <FacilityTrainingNeedsPage
          facilityId={assessment.facilityId}
          facilityName={facility?.name ?? 'Facility'}
          assessmentId={assessment.id}
          organizationAssignmentId={organizationAssignmentId}
          recommendations={recommendations}
          findings={findings}
        />
      ) : null}
    </main>
  )
}
