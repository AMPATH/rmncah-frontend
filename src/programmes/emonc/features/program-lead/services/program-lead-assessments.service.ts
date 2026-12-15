
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

export type ProgramLeadAssessmentType =
  | 'SECTION_QUIZ'
  | 'FINAL_EXAM'

export type ProgramLeadQuestionType =
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'

export interface ProgramLeadAssessmentQuestion {
  id: string
  assessmentId: string
  questionText: string
  type: ProgramLeadQuestionType
  options: string[] | null
  correctAnswer?: string
  points: number
  displayOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface ProgramLeadAssessment {
  id: string
  title: string
  description: string | null
  type: ProgramLeadAssessmentType
  trainingModuleId: string
  moduleSectionId: string | null
  passMark: number
  isPublished: boolean
  createdAt: string
  updatedAt: string
  questions?: ProgramLeadAssessmentQuestion[]
}

export interface AssessmentPayload {
  title: string
  description?: string
  type: ProgramLeadAssessmentType
  trainingModuleId: string
  moduleSectionId?: string
  passMark?: number
}

export interface AssessmentQuestionPayload {
  assessmentId: string
  questionText: string
  type: ProgramLeadQuestionType
  options?: string[]
  correctAnswer: string
  points?: number
  displayOrder?: number
}

interface ApiListResponse<T> {
  data: T[]
  meta?: {
    total?: number
    page?: number
    limit?: number
    totalPages?: number
  }
}

async function requestData<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await backendRequest<T>(path, init)
  return response.data
}

function unwrapList<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value as T[]
  }

  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>

    if (Array.isArray(record.data)) {
      return record.data as T[]
    }
  }

  throw new Error(
    'The assessments service returned an invalid list.',
  )
}

function normalizeQuestion(
  question: ProgramLeadAssessmentQuestion,
): ProgramLeadAssessmentQuestion {
  if (
    !question.id ||
    !question.assessmentId ||
    !question.questionText
  ) {
    throw new Error(
      'The assessments service returned an incomplete question.',
    )
  }

  if (
    question.type !== 'MULTIPLE_CHOICE' &&
    question.type !== 'TRUE_FALSE'
  ) {
    throw new Error(
      `Unsupported question type: ${String(question.type)}`,
    )
  }

  return {
    ...question,
    options: question.options ?? null,
    points: Number(question.points),
    displayOrder: Number(question.displayOrder),
    isActive: Boolean(question.isActive),
  }
}

function normalizeAssessment(
  assessment: ProgramLeadAssessment,
): ProgramLeadAssessment {
  if (
    !assessment.id ||
    !assessment.title ||
    !assessment.trainingModuleId
  ) {
    throw new Error(
      'The assessments service returned an incomplete assessment.',
    )
  }

  if (
    assessment.type !== 'SECTION_QUIZ' &&
    assessment.type !== 'FINAL_EXAM'
  ) {
    throw new Error(
      `Unsupported assessment type: ${String(assessment.type)}`,
    )
  }

  return {
    ...assessment,
    description: assessment.description ?? null,
    moduleSectionId: assessment.moduleSectionId ?? null,
    passMark: Number(assessment.passMark),
    isPublished: Boolean(assessment.isPublished),
    questions: Array.isArray(assessment.questions)
      ? assessment.questions.map(normalizeQuestion)
      : undefined,
  }
}

export async function getProgramLeadAssessments(): Promise<
  ProgramLeadAssessment[]
> {
  const response = await requestData<
    ApiListResponse<ProgramLeadAssessment> |
    ProgramLeadAssessment[]
  >('/emonc/assessments')

  return unwrapList<ProgramLeadAssessment>(response)
    .map(normalizeAssessment)
}

export async function getProgramLeadAssessment(
  assessmentId: string,
): Promise<ProgramLeadAssessment> {
  const assessment = await requestData<ProgramLeadAssessment>(
    `/emonc/assessments/${encodeURIComponent(assessmentId)}`,
  )

  return normalizeAssessment(assessment)
}

export async function getProgramLeadAssessmentQuestions(
  assessmentId: string,
): Promise<ProgramLeadAssessmentQuestion[]> {
  const response = await requestData<
    ApiListResponse<ProgramLeadAssessmentQuestion> |
    ProgramLeadAssessmentQuestion[]
  >(
    `/emonc/assessments/${encodeURIComponent(assessmentId)}/questions`,
  )

  return unwrapList<ProgramLeadAssessmentQuestion>(response)
    .map(normalizeQuestion)
}

export async function createProgramLeadAssessment(
  payload: AssessmentPayload,
): Promise<ProgramLeadAssessment> {
  const assessment = await requestData<ProgramLeadAssessment>(
    '/emonc/assessments',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )

  return normalizeAssessment(assessment)
}

export async function updateProgramLeadAssessment(
  assessmentId: string,
  payload: Partial<AssessmentPayload>,
): Promise<ProgramLeadAssessment> {
  const assessment = await requestData<ProgramLeadAssessment>(
    `/emonc/assessments/${encodeURIComponent(assessmentId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  )

  return normalizeAssessment(assessment)
}

export async function publishProgramLeadAssessment(
  assessmentId: string,
): Promise<void> {
  await requestData<unknown>(
    `/emonc/assessments/${encodeURIComponent(assessmentId)}/publish`,
    { method: 'PATCH' },
  )
}

export async function unpublishProgramLeadAssessment(
  assessmentId: string,
): Promise<void> {
  await requestData<unknown>(
    `/emonc/assessments/${encodeURIComponent(assessmentId)}/unpublish`,
    { method: 'PATCH' },
  )
}

export async function createProgramLeadAssessmentQuestion(
  payload: AssessmentQuestionPayload,
): Promise<ProgramLeadAssessmentQuestion> {
  const question = await requestData<ProgramLeadAssessmentQuestion>(
    '/emonc/assessments/questions',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )

  return normalizeQuestion(question)
}

export async function updateProgramLeadAssessmentQuestion(
  questionId: string,
  payload: Partial<AssessmentQuestionPayload>,
): Promise<ProgramLeadAssessmentQuestion> {
  const question = await requestData<ProgramLeadAssessmentQuestion>(
    `/emonc/assessments/questions/${encodeURIComponent(questionId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  )

  return normalizeQuestion(question)
}

export async function deactivateProgramLeadAssessmentQuestion(
  questionId: string,
): Promise<void> {
  await backendRequest(
    `/emonc/assessments/questions/${encodeURIComponent(questionId)}`,
    { method: 'DELETE' },
  )
}
