
import { useEffect, useMemo, useState } from 'react'

import {
  Button,
  InlineNotification,
  Modal,
  Search,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  TextArea,
  TextInput,
} from '@carbon/react'

import {
  Add,
  CheckmarkFilled,
  Edit,
  TrashCan,
} from '@carbon/icons-react'

import {
  getProgramLeadModuleSectionsData,
  type ProgramLeadModuleSection,
} from '../services/program-lead-module-sections.service'

import type {
  ProgramLeadTrainingModule,
} from '../services/program-lead-training-modules.service'

import {
  createProgramLeadAssessment,
  createProgramLeadAssessmentQuestion,
  deactivateProgramLeadAssessmentQuestion,
  getProgramLeadAssessment,
  getProgramLeadAssessments,
  publishProgramLeadAssessment,
  unpublishProgramLeadAssessment,
  updateProgramLeadAssessment,
  updateProgramLeadAssessmentQuestion,
  type AssessmentPayload,
  type AssessmentQuestionPayload,
  type ProgramLeadAssessment,
  type ProgramLeadAssessmentQuestion,
  type ProgramLeadAssessmentType,
  type ProgramLeadQuestionType,
} from '../services/program-lead-assessments.service'

import '../styles/program-lead-assessment-questions.scss'

interface AssessmentQuestionsPageProps {
  title: string
}

interface AssessmentFormState {
  title: string
  description: string
  type: ProgramLeadAssessmentType
  trainingModuleId: string
  moduleSectionId: string
  passMark: string
}

interface QuestionFormState {
  questionText: string
  type: ProgramLeadQuestionType
  options: string
  correctAnswer: string
  points: string
}

type AssessmentFilter = 'all' | 'published' | 'draft'
type AssessmentTypeFilter = 'all' | ProgramLeadAssessmentType

const emptyAssessmentForm: AssessmentFormState = {
  title: '',
  description: '',
  type: 'SECTION_QUIZ',
  trainingModuleId: '',
  moduleSectionId: '',
  passMark: '80',
}

const emptyQuestionForm: QuestionFormState = {
  questionText: '',
  type: 'MULTIPLE_CHOICE',
  options: '',
  correctAnswer: '',
  points: '1',
}

const assessmentHeaders = [
  'Assessment',
  'Module',
  'Type',
  'Questions',
  'Pass mark',
  'Status',
  'Actions',
]

const questionHeaders = [
  'Order',
  'Question',
  'Type',
  'Points',
  'Status',
  'Actions',
]

const getErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  return error instanceof Error && error.message
    ? error.message
    : fallback
}

const formatDate = (value: string | null | undefined): string => {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const getAssessmentTypeLabel = (
  type: ProgramLeadAssessmentType,
): string => {
  return type === 'SECTION_QUIZ' ? 'Section quiz' : 'Final exam'
}

const AssessmentQuestionsPage = ({
  title,
}: AssessmentQuestionsPageProps) => {
  const [modules, setModules] = useState<ProgramLeadTrainingModule[]>([])
  const [sections, setSections] = useState<ProgramLeadModuleSection[]>([])
  const [assessments, setAssessments] = useState<ProgramLeadAssessment[]>([])

  const [selectedAssessment, setSelectedAssessment] =
    useState<ProgramLeadAssessment | null>(null)

  const [loading, setLoading] = useState(true)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [moduleFilter, setModuleFilter] = useState('all')
  const [typeFilter, setTypeFilter] =
    useState<AssessmentTypeFilter>('all')
  const [statusFilter, setStatusFilter] =
    useState<AssessmentFilter>('all')

  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false)
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false)

  const [isSaving, setIsSaving] = useState(false)
  const [isActing, setIsActing] = useState(false)

  const [assessmentForm, setAssessmentForm] =
    useState<AssessmentFormState>(emptyAssessmentForm)

  const [questionForm, setQuestionForm] =
    useState<QuestionFormState>(emptyQuestionForm)

  const [editingQuestion, setEditingQuestion] =
    useState<ProgramLeadAssessmentQuestion | null>(null)

  const [questionToDeactivate, setQuestionToDeactivate] =
    useState<ProgramLeadAssessmentQuestion | null>(null)

  const [assessmentToUpdate, setAssessmentToUpdate] =
    useState<ProgramLeadAssessment | null>(null)

  const availableSections = useMemo(() => {
    return sections
      .filter(
        (section) =>
          section.trainingModuleId === assessmentForm.trainingModuleId &&
          section.isActive,
      )
      .sort((a, b) => a.displayOrder - b.displayOrder)
  }, [sections, assessmentForm.trainingModuleId])

  const activeQuestions = useMemo(() => {
    return (selectedAssessment?.questions ?? [])
      .filter((question) => question.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder)
  }, [selectedAssessment])

  const filteredAssessments = useMemo(() => {
    const search = searchTerm.trim().toLowerCase()

    return assessments.filter((assessment) => {
      const module = modules.find(
        (item) => item.id === assessment.trainingModuleId,
      )

      const matchesSearch =
        !search ||
        assessment.title.toLowerCase().includes(search) ||
        (assessment.description ?? '').toLowerCase().includes(search) ||
        (module?.title ?? '').toLowerCase().includes(search)

      const matchesModule =
        moduleFilter === 'all' ||
        assessment.trainingModuleId === moduleFilter

      const matchesType =
        typeFilter === 'all' ||
        assessment.type === typeFilter

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'published' && assessment.isPublished) ||
        (statusFilter === 'draft' && !assessment.isPublished)

      return (
        matchesSearch &&
        matchesModule &&
        matchesType &&
        matchesStatus
      )
    })
  }, [
    assessments,
    modules,
    searchTerm,
    moduleFilter,
    typeFilter,
    statusFilter,
  ])

  const statistics = useMemo(() => ({
    total: assessments.length,
    published: assessments.filter(
      (assessment) => assessment.isPublished,
    ).length,
    drafts: assessments.filter(
      (assessment) => !assessment.isPublished,
    ).length,
    questions: assessments.reduce(
      (total, assessment) =>
        total +
        (assessment.questions?.filter(
          (question) => question.isActive,
        ).length ?? 0),
      0,
    ),
  }), [assessments])

  const selectedModule = selectedAssessment
    ? modules.find(
        (module) => module.id === selectedAssessment.trainingModuleId,
      )
    : null

  const selectedSection = selectedAssessment?.moduleSectionId
    ? sections.find(
        (section) => section.id === selectedAssessment.moduleSectionId,
      )
    : null

  const loadData = async (): Promise<ProgramLeadAssessment[]> => {
    const [moduleData, assessmentData] = await Promise.all([
      getProgramLeadModuleSectionsData(),
      getProgramLeadAssessments(),
    ])

    setModules(moduleData.modules)
    setSections(moduleData.sections)
    setAssessments(assessmentData)

    return assessmentData
  }

  useEffect(() => {
    let cancelled = false

    const fetchInitialData = async () => {
      try {
        const [moduleData, assessmentData] = await Promise.all([
          getProgramLeadModuleSectionsData(),
          getProgramLeadAssessments(),
        ])

        if (cancelled) return

        setModules(moduleData.modules)
        setSections(moduleData.sections)
        setAssessments(assessmentData)
        setLoadError(null)
      } catch (error) {
        if (cancelled) return

        setLoadError(
          getErrorMessage(
            error,
            'Assessment questions could not be loaded.',
          ),
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void fetchInitialData()

    return () => {
      cancelled = true
    }
  }, [])

  const refreshAssessments = async (selectedId?: string) => {
    const refreshed = await loadData()
    const id = selectedId ?? selectedAssessment?.id

    if (id) {
      const detail = await getProgramLeadAssessment(id)
      setSelectedAssessment(detail)
    } else {
      setSelectedAssessment(null)
    }

    return refreshed
  }

  const openAssessmentDetails = async (
    assessment: ProgramLeadAssessment,
  ) => {
    setSelectedAssessment(assessment)
    setDetailsLoading(true)
    setActionError(null)

    try {
      const detail = await getProgramLeadAssessment(assessment.id)
      setSelectedAssessment(detail)
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'Assessment details could not be loaded.',
        ),
      )
    } finally {
      setDetailsLoading(false)
    }
  }

  const openCreateAssessment = () => {
    setAssessmentToUpdate(null)
    setAssessmentForm(emptyAssessmentForm)
    setActionError(null)
    setIsAssessmentModalOpen(true)
  }

  const openEditAssessment = () => {
    if (!selectedAssessment || selectedAssessment.isPublished) return

    setAssessmentToUpdate(selectedAssessment)
    setAssessmentForm({
      title: selectedAssessment.title,
      description: selectedAssessment.description ?? '',
      type: selectedAssessment.type,
      trainingModuleId: selectedAssessment.trainingModuleId,
      moduleSectionId: selectedAssessment.moduleSectionId ?? '',
      passMark: String(selectedAssessment.passMark),
    })

    setActionError(null)
    setIsAssessmentModalOpen(true)
  }

  const closeAssessmentModal = () => {
    if (isSaving) return

    setIsAssessmentModalOpen(false)
    setAssessmentToUpdate(null)
    setAssessmentForm(emptyAssessmentForm)
    setActionError(null)
  }

  const handleSaveAssessment = async () => {
    const titleValue = assessmentForm.title.trim()
    const passMark = Number(assessmentForm.passMark)

    if (
      !titleValue ||
      !assessmentForm.trainingModuleId ||
      !Number.isFinite(passMark) ||
      passMark < 0 ||
      passMark > 100
    ) {
      setActionError(
        'Enter an assessment title, select a training module, and provide a pass mark between 0 and 100.',
      )
      return
    }

    if (
      assessmentForm.type === 'SECTION_QUIZ' &&
      !assessmentForm.moduleSectionId
    ) {
      setActionError('Select a module section for this section quiz.')
      return
    }

    const payload: AssessmentPayload = {
      title: titleValue,
      description: assessmentForm.description.trim() || undefined,
      type: assessmentForm.type,
      trainingModuleId: assessmentForm.trainingModuleId,
      passMark,
      ...(assessmentForm.type === 'SECTION_QUIZ'
        ? { moduleSectionId: assessmentForm.moduleSectionId }
        : {}),
    }

    setIsSaving(true)
    setActionError(null)

    try {
      if (assessmentToUpdate) {
        await updateProgramLeadAssessment(
          assessmentToUpdate.id,
          {
            title: payload.title,
            description: payload.description,
            passMark: payload.passMark,
          },
        )

        await refreshAssessments(assessmentToUpdate.id)
      } else {
        const created = await createProgramLeadAssessment(payload)
        await refreshAssessments(created.id)
      }

      setIsAssessmentModalOpen(false)
      setAssessmentToUpdate(null)
      setAssessmentForm(emptyAssessmentForm)
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'The assessment could not be saved.',
        ),
      )
    } finally {
      setIsSaving(false)
    }
  }

  const openCreateQuestion = () => {
    if (!selectedAssessment || selectedAssessment.isPublished) return

    setEditingQuestion(null)
    setQuestionForm(emptyQuestionForm)
    setActionError(null)
    setIsQuestionModalOpen(true)
  }

  const openEditQuestion = (
    question: ProgramLeadAssessmentQuestion,
  ) => {
    if (!selectedAssessment || selectedAssessment.isPublished) return

    if (!question.correctAnswer) {
      setActionError(
        'The correct answer is not available from the assessment detail response. The question cannot be edited safely.',
      )
      return
    }

    setEditingQuestion(question)
    setQuestionForm({
      questionText: question.questionText,
      type: question.type,
      options: question.options?.join('\n') ?? '',
      correctAnswer: question.correctAnswer,
      points: String(question.points),
    })

    setActionError(null)
    setIsQuestionModalOpen(true)
  }

  const closeQuestionModal = () => {
    if (isSaving) return

    setIsQuestionModalOpen(false)
    setEditingQuestion(null)
    setQuestionForm(emptyQuestionForm)
    setActionError(null)
  }

  const handleSaveQuestion = async () => {
    if (!selectedAssessment) return

    const questionText = questionForm.questionText.trim()
    const points = Number(questionForm.points)

    if (
      !questionText ||
      !Number.isInteger(points) ||
      points < 1 ||
      points > 100
    ) {
      setActionError(
        'Enter the question text and a whole-number point value between 1 and 100.',
      )
      return
    }

    const options = questionForm.type === 'MULTIPLE_CHOICE'
      ? questionForm.options
          .split('\n')
          .map((option) => option.trim())
          .filter(Boolean)
      : undefined

    if (
      questionForm.type === 'MULTIPLE_CHOICE' &&
      (!options || options.length < 2)
    ) {
      setActionError(
        'Multiple-choice questions require at least two options.',
      )
      return
    }

    if (
      options &&
      new Set(options.map((option) => option.toLowerCase())).size !==
        options.length
    ) {
      setActionError('Each multiple-choice option must be unique.')
      return
    }

    const correctAnswer = questionForm.type === 'TRUE_FALSE'
      ? questionForm.correctAnswer.toUpperCase()
      : questionForm.correctAnswer.trim()

    if (
      questionForm.type === 'TRUE_FALSE' &&
      !['TRUE', 'FALSE'].includes(correctAnswer)
    ) {
      setActionError('Select TRUE or FALSE as the correct answer.')
      return
    }

    if (
      questionForm.type === 'MULTIPLE_CHOICE' &&
      (!options || !options.includes(correctAnswer))
    ) {
      setActionError(
        'The correct answer must match one of the options exactly.',
      )
      return
    }

    const payload: AssessmentQuestionPayload = {
      assessmentId: selectedAssessment.id,
      questionText,
      type: questionForm.type,
      options,
      correctAnswer,
      points,
      ...(editingQuestion
        ? {}
        : { displayOrder: activeQuestions.length + 1 }),
    }

    setIsSaving(true)
    setActionError(null)

    try {
      if (editingQuestion) {
        await updateProgramLeadAssessmentQuestion(
          editingQuestion.id,
          {
            questionText: payload.questionText,
            type: payload.type,
            options: payload.options,
            correctAnswer: payload.correctAnswer,
            points: payload.points,
          },
        )
      } else {
        await createProgramLeadAssessmentQuestion(payload)
      }

      const detail = await getProgramLeadAssessment(selectedAssessment.id)
      setSelectedAssessment(detail)

      const refreshed = await getProgramLeadAssessments()
      setAssessments(refreshed)

      setIsQuestionModalOpen(false)
      setEditingQuestion(null)
      setQuestionForm(emptyQuestionForm)
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'The question could not be saved.',
        ),
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeactivateQuestion = async () => {
    if (!questionToDeactivate || !selectedAssessment || isActing) return

    setIsActing(true)
    setActionError(null)

    try {
      await deactivateProgramLeadAssessmentQuestion(
        questionToDeactivate.id,
      )

      const detail = await getProgramLeadAssessment(selectedAssessment.id)
      setSelectedAssessment(detail)

      const refreshed = await getProgramLeadAssessments()
      setAssessments(refreshed)

      setQuestionToDeactivate(null)
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'The question could not be deactivated.',
        ),
      )
    } finally {
      setIsActing(false)
    }
  }

  const handlePublishToggle = async () => {
    if (!selectedAssessment || isActing) return

    if (!selectedAssessment.isPublished && activeQuestions.length === 0) {
      setActionError(
        'Add at least one active question before publishing this assessment.',
      )
      return
    }

    setIsActing(true)
    setActionError(null)

    try {
      if (selectedAssessment.isPublished) {
        await unpublishProgramLeadAssessment(selectedAssessment.id)
      } else {
        await publishProgramLeadAssessment(selectedAssessment.id)
      }

      await refreshAssessments(selectedAssessment.id)
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'The assessment status could not be updated.',
        ),
      )
    } finally {
      setIsActing(false)
    }
  }

  const handleAssessmentTypeChange = (
    value: ProgramLeadAssessmentType,
  ) => {
    setAssessmentForm((current) => ({
      ...current,
      type: value,
      moduleSectionId: value === 'FINAL_EXAM'
        ? ''
        : current.moduleSectionId,
    }))
  }

  const handleModuleChange = (value: string) => {
    setAssessmentForm((current) => ({
      ...current,
      trainingModuleId: value,
      moduleSectionId: '',
    }))
  }

  const getModuleName = (moduleId: string): string => {
    return modules.find((module) => module.id === moduleId)?.title ?? '—'
  }

  const getSectionName = (sectionId: string | null): string => {
    if (!sectionId) return '—'

    return sections.find((section) => section.id === sectionId)?.title ?? '—'
  }

  return (
    <div className="program-assessment-questions">
      <header className="program-assessment-questions__header">
        <div>
          <span className="program-assessment-questions__eyebrow">
            CURRICULUM MANAGEMENT
          </span>
          <h1 className="program-assessment-questions__title">{title}</h1>
          <p className="program-assessment-questions__description">
            Create and manage module assessments, section quizzes, and assessment questions.
          </p>
        </div>

        <Button
          renderIcon={Add}
          onClick={openCreateAssessment}
          disabled={loading || modules.length === 0}
        >
          Create assessment
        </Button>
      </header>

      {loadError && (
        <InlineNotification
          kind="error"
          title="Unable to load assessments"
          subtitle={loadError}
          lowContrast
          hideCloseButton
        />
      )}

      {actionError && (
        <InlineNotification
          kind="error"
          title="Action could not be completed"
          subtitle={actionError}
          lowContrast
          onCloseButtonClick={() => setActionError(null)}
        />
      )}

      <section className="program-assessment-questions__statistics">
        <div className="program-assessment-questions__stat-card">
          <span>Total assessments</span>
          <strong>{statistics.total}</strong>
        </div>

        <div className="program-assessment-questions__stat-card">
          <span>Published</span>
          <strong>{statistics.published}</strong>
        </div>

        <div className="program-assessment-questions__stat-card">
          <span>Drafts</span>
          <strong>{statistics.drafts}</strong>
        </div>

        <div className="program-assessment-questions__stat-card">
          <span>Active questions</span>
          <strong>{statistics.questions}</strong>
        </div>
      </section>

      <section className="program-assessment-questions__directory">
        <div className="program-assessment-questions__directory-header">
          <div>
            <h2>Assessment directory</h2>
            <p>Assessments configured across training modules.</p>
          </div>

          <span className="program-assessment-questions__record-count">
            {filteredAssessments.length} records
          </span>
        </div>

        <div className="program-assessment-questions__toolbar">
          <div>
            <Search
              labelText="Search assessments"
              placeholder="Search by title or module"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.currentTarget.value)
              }
              size="md"
            />
          </div>

          <Select
            id="assessment-module-filter"
            labelText="Training module"
            value={moduleFilter}
            onChange={(event) =>
              setModuleFilter(event.currentTarget.value)
            }
          >
            <SelectItem value="all" text="All modules" />
            {modules.map((module) => (
              <SelectItem
                key={module.id}
                value={module.id}
                text={module.title}
              />
            ))}
          </Select>

          <Select
            id="assessment-type-filter"
            labelText="Assessment type"
            value={typeFilter}
            onChange={(event) =>
              setTypeFilter(
                event.currentTarget.value as AssessmentTypeFilter,
              )
            }
          >
            <SelectItem value="all" text="All types" />
            <SelectItem value="SECTION_QUIZ" text="Section quiz" />
            <SelectItem value="FINAL_EXAM" text="Final exam" />
          </Select>

          <Select
            id="assessment-status-filter"
            labelText="Status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.currentTarget.value as AssessmentFilter,
              )
            }
          >
            <SelectItem value="all" text="All statuses" />
            <SelectItem value="published" text="Published" />
            <SelectItem value="draft" text="Draft" />
          </Select>
        </div>

        <div className="program-assessment-questions__table-container">
          <Table>
            <TableHead>
              <TableRow>
                {assessmentHeaders.map((header) => (
                  <TableHeader key={header}>{header}</TableHeader>
                ))}
              </TableRow>
            </TableHead>

            <TableBody>
              {filteredAssessments.map((assessment) => (
                <TableRow
                  key={assessment.id}
                  className={
                    selectedAssessment?.id === assessment.id
                      ? 'program-assessment-questions__selected-row'
                      : ''
                  }
                >
                  <TableCell>
                    <button
                      type="button"
                      className="program-assessment-questions__record-link"
                      onClick={() =>
                        void openAssessmentDetails(assessment)
                      }
                    >
                      <strong>{assessment.title}</strong>
                      <span>
                        Updated {formatDate(assessment.updatedAt)}
                      </span>
                    </button>
                  </TableCell>

                  <TableCell>
                    {getModuleName(assessment.trainingModuleId)}
                  </TableCell>

                  <TableCell>
                    {getAssessmentTypeLabel(assessment.type)}
                  </TableCell>

                  <TableCell>
                    {assessment.questions?.filter(
                      (question) => question.isActive,
                    ).length ?? '—'}
                  </TableCell>

                  <TableCell>{assessment.passMark}%</TableCell>

                  <TableCell>
                    <Tag type={assessment.isPublished ? 'green' : 'gray'}>
                      {assessment.isPublished ? 'Published' : 'Draft'}
                    </Tag>
                  </TableCell>

                  <TableCell>
                    <Button
                      kind="ghost"
                      size="sm"
                      onClick={() =>
                        void openAssessmentDetails(assessment)
                      }
                    >
                      Manage
                    </Button>
                  </TableCell>
                </TableRow>
              ))}

              {!loading && filteredAssessments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={assessmentHeaders.length}>
                    <div className="program-assessment-questions__empty">
                      {assessments.length === 0
                        ? 'No assessments have been created yet.'
                        : 'No assessments match the selected filters.'}
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {loading && (
                <TableRow>
                  <TableCell colSpan={assessmentHeaders.length}>
                    <div className="program-assessment-questions__empty">
                      Loading assessments…
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      {selectedAssessment && (
        <section className="program-assessment-questions__details">
          <div className="program-assessment-questions__details-header">
            <div>
              <span className="program-assessment-questions__eyebrow">
                ASSESSMENT DETAILS
              </span>

              <h2>{selectedAssessment.title}</h2>

              <p>
                {selectedModule?.title ?? 'Training module'}
                {selectedAssessment.type === 'SECTION_QUIZ' &&
                  ` · ${selectedSection?.title ?? getSectionName(selectedAssessment.moduleSectionId)}`}
              </p>
            </div>

            <div className="program-assessment-questions__details-actions">
              <Tag type={selectedAssessment.isPublished ? 'green' : 'gray'}>
                {selectedAssessment.isPublished ? 'Published' : 'Draft'}
              </Tag>

              {!selectedAssessment.isPublished && (
                <Button
                  kind="tertiary"
                  size="sm"
                  renderIcon={Edit}
                  onClick={openEditAssessment}
                >
                  Edit assessment
                </Button>
              )}

              <Button
                kind={selectedAssessment.isPublished ? 'secondary' : 'primary'}
                size="sm"
                renderIcon={CheckmarkFilled}
                onClick={() => void handlePublishToggle()}
                disabled={isActing || detailsLoading}
              >
                {selectedAssessment.isPublished ? 'Unpublish' : 'Publish'}
              </Button>
            </div>
          </div>

          <div className="program-assessment-questions__metadata">
            <div>
              <span>Assessment type</span>
              <strong>
                {getAssessmentTypeLabel(selectedAssessment.type)}
              </strong>
            </div>

            <div>
              <span>Pass mark</span>
              <strong>{selectedAssessment.passMark}%</strong>
            </div>

            <div>
              <span>Active questions</span>
              <strong>{activeQuestions.length}</strong>
            </div>

            <div>
              <span>Last updated</span>
              <strong>{formatDate(selectedAssessment.updatedAt)}</strong>
            </div>
          </div>

          {selectedAssessment.description && (
            <p className="program-assessment-questions__assessment-description">
              {selectedAssessment.description}
            </p>
          )}

          <div className="program-assessment-questions__question-header">
            <div>
              <h3>Assessment questions</h3>
              <p>
                Manage the questions and correct answers for this assessment.
              </p>
            </div>

            <Button
              size="sm"
              renderIcon={Add}
              onClick={openCreateQuestion}
              disabled={
                selectedAssessment.isPublished ||
                detailsLoading ||
                isActing
              }
            >
              Add question
            </Button>
          </div>

          {selectedAssessment.isPublished && (
            <InlineNotification
              kind="info"
              title="Assessment is published"
              subtitle="Unpublish this assessment before changing its questions."
              lowContrast
              hideCloseButton
            />
          )}

          {detailsLoading ? (
            <div className="program-assessment-questions__empty">
              Loading assessment details…
            </div>
          ) : (
            <div className="program-assessment-questions__table-container">
              <Table>
                <TableHead>
                  <TableRow>
                    {questionHeaders.map((header) => (
                      <TableHeader key={header}>{header}</TableHeader>
                    ))}
                  </TableRow>
                </TableHead>

                <TableBody>
                  {activeQuestions.map((question) => (
                    <TableRow key={question.id}>
                      <TableCell>{question.displayOrder}</TableCell>

                      <TableCell>
                        <div className="program-assessment-questions__question-text">
                          {question.questionText}
                        </div>
                      </TableCell>

                      <TableCell>
                        {question.type === 'MULTIPLE_CHOICE'
                          ? 'Multiple choice'
                          : 'True / False'}
                      </TableCell>

                      <TableCell>{question.points}</TableCell>

                      <TableCell>
                        <Tag type="green">Active</Tag>
                      </TableCell>

                      <TableCell>
                        <div className="program-assessment-questions__row-actions">
                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={Edit}
                            iconDescription="Edit question"
                            onClick={() => openEditQuestion(question)}
                            disabled={
                              selectedAssessment.isPublished || isActing
                            }
                          />

                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={TrashCan}
                            iconDescription="Deactivate question"
                            onClick={() =>
                              setQuestionToDeactivate(question)
                            }
                            disabled={
                              selectedAssessment.isPublished || isActing
                            }
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}

                  {activeQuestions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={questionHeaders.length}>
                        <div className="program-assessment-questions__empty">
                          No active questions have been added to this assessment.
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      )}

      <Modal
        open={isAssessmentModalOpen}
        modalHeading={
          assessmentToUpdate ? 'Edit assessment' : 'Create assessment'
        }
        primaryButtonText={
          assessmentToUpdate ? 'Save changes' : 'Create assessment'
        }
        secondaryButtonText="Cancel"
        primaryButtonDisabled={isSaving}
        onRequestClose={closeAssessmentModal}
        onRequestSubmit={() => void handleSaveAssessment()}
        size="md"
      >
        <div className="program-assessment-questions__form">
          {actionError && (
            <InlineNotification
              kind="error"
              title="Unable to save"
              subtitle={actionError}
              lowContrast
              hideCloseButton
            />
          )}

          <TextInput
            id="assessment-title"
            labelText="Assessment title"
            value={assessmentForm.title}
            onChange={(event) => {
              const value = event.currentTarget.value
              setAssessmentForm((current) => ({
                ...current,
                title: value,
              }))
            }}
            required
          />

          <TextArea
            id="assessment-description"
            labelText="Description"
            value={assessmentForm.description}
            onChange={(event) => {
              const value = event.currentTarget.value
              setAssessmentForm((current) => ({
                ...current,
                description: value,
              }))
            }}
            rows={3}
          />

          <Select
            id="assessment-type"
            labelText="Assessment type"
            value={assessmentForm.type}
            disabled={Boolean(assessmentToUpdate)}
            onChange={(event) =>
              handleAssessmentTypeChange(
                event.currentTarget.value as ProgramLeadAssessmentType,
              )
            }
          >
            <SelectItem value="SECTION_QUIZ" text="Section quiz" />
            <SelectItem value="FINAL_EXAM" text="Final exam" />
          </Select>

          <Select
            id="assessment-training-module"
            labelText="Training module"
            value={assessmentForm.trainingModuleId}
            disabled={Boolean(assessmentToUpdate)}
            onChange={(event) =>
              handleModuleChange(event.currentTarget.value)
            }
          >
            <SelectItem value="" text="Select a training module" />

            {modules.map((module) => (
              <SelectItem
                key={module.id}
                value={module.id}
                text={module.title}
              />
            ))}
          </Select>

          {assessmentForm.type === 'SECTION_QUIZ' && (
            <Select
              id="assessment-module-section"
              labelText="Module section"
              value={assessmentForm.moduleSectionId}
              disabled={Boolean(assessmentToUpdate)}
              onChange={(event) => {
                const value = event.currentTarget.value
                setAssessmentForm((current) => ({
                  ...current,
                  moduleSectionId: value,
                }))
              }}
            >
              <SelectItem value="" text="Select a module section" />

              {availableSections.map((section) => (
                <SelectItem
                  key={section.id}
                  value={section.id}
                  text={section.title}
                />
              ))}
            </Select>
          )}

          <TextInput
            id="assessment-pass-mark"
            labelText="Pass mark (%)"
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={assessmentForm.passMark}
            onChange={(event) => {
              const value = event.currentTarget.value
              setAssessmentForm((current) => ({
                ...current,
                passMark: value,
              }))
            }}
          />
        </div>
      </Modal>

      <Modal
        open={isQuestionModalOpen}
        modalHeading={editingQuestion ? 'Edit question' : 'Add question'}
        primaryButtonText={editingQuestion ? 'Save changes' : 'Add question'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={isSaving}
        onRequestClose={closeQuestionModal}
        onRequestSubmit={() => void handleSaveQuestion()}
        size="lg"
      >
        <div className="program-assessment-questions__form">
          {actionError && (
            <InlineNotification
              kind="error"
              title="Unable to save question"
              subtitle={actionError}
              lowContrast
              hideCloseButton
            />
          )}

          <TextArea
            id="question-text"
            labelText="Question"
            value={questionForm.questionText}
            onChange={(event) => {
              const value = event.currentTarget.value
              setQuestionForm((current) => ({
                ...current,
                questionText: value,
              }))
            }}
            rows={4}
          />

          <Select
            id="question-type"
            labelText="Question type"
            value={questionForm.type}
            onChange={(event) => {
              const value = event.currentTarget.value as ProgramLeadQuestionType
              setQuestionForm((current) => ({
                ...current,
                type: value,
                options: '',
                correctAnswer: '',
              }))
            }}
          >
            <SelectItem value="MULTIPLE_CHOICE" text="Multiple choice" />
            <SelectItem value="TRUE_FALSE" text="True / False" />
          </Select>

          {questionForm.type === 'MULTIPLE_CHOICE' && (
            <TextArea
              id="question-options"
              labelText="Answer options"
              helperText="Enter one option per line. At least two unique options are required."
              value={questionForm.options}
              onChange={(event) => {
                const value = event.currentTarget.value
                setQuestionForm((current) => ({
                  ...current,
                  options: value,
                }))
              }}
              rows={5}
            />
          )}

          {questionForm.type === 'MULTIPLE_CHOICE' ? (
            <TextInput
              id="question-correct-answer"
              labelText="Correct answer"
              helperText="Enter the exact text of one of the options above."
              value={questionForm.correctAnswer}
              onChange={(event) => {
                const value = event.currentTarget.value
                setQuestionForm((current) => ({
                  ...current,
                  correctAnswer: value,
                }))
              }}
            />
          ) : (
            <Select
              id="question-true-false-answer"
              labelText="Correct answer"
              value={questionForm.correctAnswer}
              onChange={(event) => {
                const value = event.currentTarget.value
                setQuestionForm((current) => ({
                  ...current,
                  correctAnswer: value,
                }))
              }}
            >
              <SelectItem value="" text="Select the correct answer" />
              <SelectItem value="TRUE" text="True" />
              <SelectItem value="FALSE" text="False" />
            </Select>
          )}

          <TextInput
            id="question-points"
            labelText="Points"
            type="number"
            min="1"
            max="100"
            step="1"
            value={questionForm.points}
            onChange={(event) => {
              const value = event.currentTarget.value
              setQuestionForm((current) => ({
                ...current,
                points: value,
              }))
            }}
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(questionToDeactivate)}
        modalHeading="Deactivate question"
        primaryButtonText="Deactivate"
        secondaryButtonText="Cancel"
        danger
        primaryButtonDisabled={isActing}
        onRequestClose={() => {
          if (!isActing) setQuestionToDeactivate(null)
        }}
        onRequestSubmit={() => void handleDeactivateQuestion()}
        size="sm"
      >
        <p>
          This question will no longer be active in the assessment. The question
          record will remain in the system.
        </p>
      </Modal>
    </div>
  )
}

export default AssessmentQuestionsPage
