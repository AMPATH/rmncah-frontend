import {
  AuthError,
  backendRequest,
  endSessionHere,
  refreshAccessToken,
} from '../../../../../app/auth/services/authApi.ts'
import { getAccessToken } from '../../../../../app/auth/services/authSession.ts'
import { clampPercent } from '../../../services/percent.ts'

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? '/backend'

export async function requestData<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await backendRequest<T>(path, init)
  return response.data
}

type ApiProgressStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED'
type ApiItemStatus = 'NOT STARTED' | 'IN_PROGRESS' | 'COMPLETED'
type ApiMaterialType = 'EBOOK' | 'SLIDES' | 'VIDEO'
type ApiAttemptStatus = 'IN_PROGRESS' | 'PASSED' | 'FAILED'

export type FeedbackCategory =
  | 'TRAINING'
  | 'MENTORSHIP'
  | 'LEARNING_MATERIALS'
  | 'FACILITY'
  | 'ORGANIZATION'
  | 'GENERAL'
type ApiFeedbackStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'RESPONDED' | 'CLOSED'

export interface ApiMenteeReport {
  cohortMemberships: { cohortId: string; cohortName: string | null; status: string }[]
}

interface ApiLearningSection {
  id: string
  title: string
  description: string | null
  displayOrder: number
  status: ApiItemStatus
  isUnlocked: boolean
}

interface ApiLearningModule {
  assignmentId: string
  id: string
  title: string
  description: string | null
  learningObjectives: string | null
  estimatedDurationMinutes: number | null
  status: ApiProgressStatus
  progressPercentage: number | string
  totalSections: number
  completedSections: number
  sections: ApiLearningSection[]
}

interface ApiLearning {
  cohort: { id: string; name: string; status: string } | null
  modules: ApiLearningModule[]
}

export interface ApiSectionMaterial {
  id: string
  title: string
  description: string | null
  type: ApiMaterialType
  fileUrl: string | null
  fileName: string | null
  externalUrl: string | null
  durationSeconds: number | null
  isRequired: boolean
  displayOrder: number
  progress: { status: ApiItemStatus; watchedPercentage: number | string | null }
}

interface ApiProgressRecord {
  id: string
  assignmentId: string
}

interface ApiDashboardAttempt {
  id: string
  attemptNumber: number
  score: number | string
  status: ApiAttemptStatus
  startedAt: string | null
  submittedAt: string | null
}

interface ApiDashboardAssessment {
  id: string
  title: string
  type: 'SECTION_QUIZ' | 'FINAL_EXAM'
  trainingModuleId: string
  moduleTitle: string | null
  sectionTitle: string | null
  passMark: number | string
  isUnlocked: boolean
  status: 'NOT_STARTED' | 'COMPLETED' | ApiAttemptStatus
  attemptCount: number
  latestAttempt: ApiDashboardAttempt | null
  passedAttempt: { id: string; score: number | string; submittedAt: string | null } | null
}

interface ApiDashboardSession {
  id: string
  moduleTitle: string | null
  title: string
  description: string | null
  trainingType: 'THEORY' | 'PRACTICAL' | 'COMBINED'
  startDate: string
  startTime: string | null
  endDate: string | null
  endTime: string | null
  venue: string | null
  notes: string | null
  status: 'PLANNED' | 'IN_PROGRESS' | string
}

export interface ApiDashboard {
  profile: {
    fullName: string
    email: string
    phoneNumber: string | null
    facilityId: string | null
    facilityName: string | null
    joinedAt: string | null
  }
  cohort: {
    id: string
    name: string
    status: string
    startDate: string | null
    endDate: string | null
    facilityName: string | null
  } | null
  mentor: { fullName: string; email: string | null; phoneNumber: string | null } | null
  learningSummary: {
    totalModules: number
    completedModules: number
    inProgressModules: number
    totalSections: number
    completedSections: number
    overallProgress: number | string
  }
  modules: {
    assignmentId: string
    id: string
    title: string
    description: string | null
    status: ApiProgressStatus
    progressPercentage: number | string
    totalSections: number
    completedSections: number
  }[]
  upcomingSessions: ApiDashboardSession[]
  assessments: {
    pending: ApiDashboardAssessment[]
    completed: ApiDashboardAssessment[]
    competency: { status: 'ASSESSED' | 'PENDING' | 'NOT_ASSESSED' }
  }
}

export interface ApiFeedback {
  id: string
  category: FeedbackCategory
  subject: string
  description: string
  status: ApiFeedbackStatus
  cohortId?: string | null
  trainingModuleId?: string | null
  cohort?: { id: string; name: string } | null
  trainingModule?: { id: string; title: string } | null
  reviewedBy?: { firstName: string; lastName: string } | null
  reviewedAt: string | null
  response: string | null
  createdAt: string
}

export type ModuleStatus = 'Not started' | 'In progress' | 'Completed'
export type MaterialType = 'E-book' | 'Slides' | 'Video'
export type AssessmentStatus = 'Not started' | 'In progress' | 'Passed' | 'Not passed'
export type FeedbackStatus = 'Sent' | 'Under review' | 'Replied' | 'Closed'

export interface MenteeMaterial {
  id: string
  title: string
  description: string
  type: MaterialType
  hasFile: boolean
  fileName: string
  externalUrl: string | null
  duration: string | null
  isRequired: boolean
  completed: boolean
  watched: number
  durationSeconds?: number | null
}

export interface MenteeSection {
  id: string
  title: string
  completed: boolean
  locked: boolean
}

export interface MenteeModule {
  assignmentId: string
  progressId: string | null
  id: string
  title: string
  description: string
  objectives: string | null
  durationMinutes: number | null
  cohortId: string
  cohortName: string
  status: ModuleStatus
  progress: number
  sections: MenteeSection[]
  completedSections: number
  materials: MenteeMaterial[]
  materialsLocked: boolean
  materialsUnavailable: boolean
}

export interface MenteeAssessment {
  id: string
  title: string
  kind: 'Section quiz' | 'Final exam'
  passMark: number
  assignmentId: string
  moduleTitle: string
  sectionTitle: string | null
  status: AssessmentStatus
  locked: boolean
  lockedReason: string | null
  attemptCount: number
  score: number | null
  lastSubmittedAt: string | null
}

export interface MenteeCohort {
  id: string
  name: string
  status: 'Active' | 'Paused' | 'Completed' | 'Transferred' | 'Removed'
}

export type SessionType = 'Theory' | 'Practical' | 'Theory and practical'

export interface MenteeSession {
  id: string
  title: string
  description: string | null
  moduleTitle: string | null
  type: SessionType
  startDate: string
  startTime: string | null
  endDate: string | null
  endTime: string | null
  venue: string | null
  notes: string | null
  happeningNow: boolean
}

export type Competency = 'Assessed' | 'Final exam to pass' | 'No final exam yet'

export interface MenteeOverview {
  name: string
  email: string
  phone: string | null
  facilityId: string | null
  facilityName: string | null
  joinedAt: string | null
  cohort: {
    id: string
    name: string
    startDate: string | null
    endDate: string | null
    facilityName: string | null
  } | null
  mentor: { name: string; email: string | null; phone: string | null } | null
  learning: {
    totalModules: number
    completedModules: number
    inProgressModules: number
    totalSections: number
    completedSections: number
    progress: number
    modules: {
      id: string
      title: string
      sectionsCount: number
      completedSections: number
      status: ModuleStatus
      progress: number
    }[]
  }
  assessments: MenteeAssessment[]
  competency: Competency
  sessions: MenteeSession[]
}

export interface MenteeResource {
  id: string
  title: string
  description: string
  type: MaterialType
  moduleTitle: string
  hasFile: boolean
  fileName: string
  externalUrl: string | null
  duration: string | null
  section?: { id: string; progressId: string | null; locked: boolean; completed: boolean }
}

export interface MenteeFeedback {
  id: string
  category: FeedbackCategory
  categoryLabel: string
  subject: string
  description: string
  status: FeedbackStatus
  cohortId: string
  cohortName: string
  moduleId: string
  moduleTitle: string
  sentAt: string
  reply: string | null
  repliedBy: string | null
  repliedAt: string | null
}

export function moduleStatusOf(status: ApiProgressStatus | undefined | null): ModuleStatus {
  switch (status) {
    case 'COMPLETED':
      return 'Completed'
    case 'IN_PROGRESS':
      return 'In progress'
    default:
      return 'Not started'
  }
}

export function materialTypeOf(type: ApiMaterialType): MaterialType {
  switch (type) {
    case 'EBOOK':
      return 'E-book'
    case 'SLIDES':
      return 'Slides'
    default:
      return 'Video'
  }
}

export const feedbackCategories: { value: FeedbackCategory; label: string }[] = [
  { value: 'TRAINING', label: 'Training' },
  { value: 'MENTORSHIP', label: 'Mentorship' },
  { value: 'LEARNING_MATERIALS', label: 'Learning materials' },
  { value: 'FACILITY', label: 'Facility' },
  { value: 'ORGANIZATION', label: 'Organisation' },
  { value: 'GENERAL', label: 'General' },
]

function feedbackStatusOf(status: ApiFeedbackStatus): FeedbackStatus {
  switch (status) {
    case 'UNDER_REVIEW':
      return 'Under review'
    case 'RESPONDED':
      return 'Replied'
    case 'CLOSED':
      return 'Closed'
    default:
      return 'Sent'
  }
}

export function formatDuration(seconds: number | null): string | null {
  if (!seconds || seconds <= 0) return null
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${Math.max(minutes, 1)} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

const cohortStatuses: Record<string, MenteeCohort['status']> = {
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
  TRANSFERRED: 'Transferred',
  REMOVED: 'Removed',
}

export function cohortsOf(report: ApiMenteeReport): MenteeCohort[] {
  const order = ['Active', 'Paused', 'Completed', 'Transferred', 'Removed']
  return report.cohortMemberships
    .map((membership) => ({
      id: membership.cohortId,
      name: membership.cohortName ?? 'Unnamed cohort',
      status: cohortStatuses[membership.status] ?? 'Removed',
    }))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
}

const sessionTypes: Record<ApiDashboardSession['trainingType'], SessionType> = {
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  COMBINED: 'Theory and practical',
}

export function toSession(item: ApiDashboardSession): MenteeSession {
  return {
    id: item.id,
    title: item.title,
    description: item.description || null,
    moduleTitle: item.moduleTitle,
    type: sessionTypes[item.trainingType] ?? 'Theory',
    startDate: item.startDate,
    startTime: item.startTime ? item.startTime.slice(0, 5) : null,
    endDate: item.endDate,
    endTime: item.endTime ? item.endTime.slice(0, 5) : null,
    venue: item.venue || null,
    notes: item.notes || null,
    happeningNow: item.status === 'IN_PROGRESS',
  }
}

export function toAssessment(
  item: ApiDashboardAssessment,
  assignmentByModule: Map<string, string>,
): MenteeAssessment {
  const status: AssessmentStatus =
    item.status === 'COMPLETED' || item.status === 'PASSED'
      ? 'Passed'
      : item.status === 'IN_PROGRESS'
        ? 'In progress'
        : item.status === 'FAILED'
          ? 'Not passed'
          : 'Not started'
  const finalExam = item.type === 'FINAL_EXAM'
  const scored = item.passedAttempt ?? (item.latestAttempt?.submittedAt ? item.latestAttempt : null)

  return {
    id: item.id,
    title: item.title,
    kind: finalExam ? 'Final exam' : 'Section quiz',
    passMark: Number(item.passMark),
    assignmentId: assignmentByModule.get(item.trainingModuleId) ?? '',
    moduleTitle: item.moduleTitle ?? '',
    sectionTitle: item.sectionTitle,
    status,
    locked: !item.isUnlocked && status !== 'Passed',
    lockedReason:
      item.isUnlocked || status === 'Passed'
        ? null
        : finalExam
          ? 'Opens when every section of the module is done.'
          : 'Opens when its section is unlocked and the required materials are done.',
    attemptCount: item.attemptCount,
    score: scored ? Number(scored.score) : null,
    lastSubmittedAt: item.latestAttempt?.submittedAt ?? null,
  }
}

const competencies: Record<ApiDashboard['assessments']['competency']['status'], Competency> = {
  ASSESSED: 'Assessed',
  PENDING: 'Final exam to pass',
  NOT_ASSESSED: 'No final exam yet',
}

export function toOverview(dashboard: ApiDashboard): MenteeOverview {
  const { profile, cohort, mentor, learningSummary } = dashboard
  const assignmentByModule = new Map(dashboard.modules.map((item) => [item.id, item.assignmentId]))
  const modules = dashboard.modules.map((item) => ({
    id: item.id,
    title: item.title,
    sectionsCount: item.totalSections,
    completedSections: item.completedSections,
    status: moduleStatusOf(item.status),
    progress: Math.round(clampPercent(item.progressPercentage)),
  }))

  return {
    name: profile.fullName,
    email: profile.email,
    phone: profile.phoneNumber || null,
    facilityId: profile.facilityId,
    facilityName: profile.facilityName,
    joinedAt: profile.joinedAt,
    cohort: cohort
      ? {
          id: cohort.id,
          name: cohort.name,
          startDate: cohort.startDate,
          endDate: cohort.endDate,
          facilityName: cohort.facilityName,
        }
      : null,
    mentor: mentor ? { name: mentor.fullName, email: mentor.email || null, phone: mentor.phoneNumber || null } : null,
    learning: {
      totalModules: learningSummary.totalModules,
      completedModules: learningSummary.completedModules,
      inProgressModules: learningSummary.inProgressModules,
      totalSections: learningSummary.totalSections,
      completedSections: learningSummary.completedSections,
      progress: Math.round(Number(learningSummary.overallProgress) || 0),
      modules,
    },
    assessments: [...dashboard.assessments.pending, ...dashboard.assessments.completed].map((item) =>
      toAssessment(item, assignmentByModule),
    ),
    competency: competencies[dashboard.assessments.competency.status] ?? 'No final exam yet',
    sessions: dashboard.upcomingSessions.map(toSession),
  }
}

export function toMaterial(item: ApiSectionMaterial): MenteeMaterial {
  return {
    id: item.id,
    title: item.title,
    description: item.description ?? '',
    type: materialTypeOf(item.type),
    hasFile: Boolean(item.fileUrl) || (item.type !== 'VIDEO' && Boolean(item.fileName)),
    fileName: item.fileName ?? '',
    externalUrl: item.externalUrl,
    duration: formatDuration(item.durationSeconds),
    isRequired: item.isRequired,
    completed: item.progress?.status === 'COMPLETED',
    watched: Math.round(clampPercent(item.progress?.watchedPercentage)),
    durationSeconds: item.durationSeconds,
  }
}

export function toModule(
  item: ApiLearningModule,
  cohort: ApiLearning['cohort'],
  progressId: string | null,
  materials: ApiSectionMaterial[] | null,
): MenteeModule {
  const sections = [...item.sections]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((section) => ({
      id: section.id,
      title: section.title,
      completed: section.status === 'COMPLETED',
      locked: !section.isUnlocked,
    }))
  const materialsLocked = !sections.some((section) => !section.locked)

  return {
    assignmentId: item.assignmentId,
    progressId,
    id: item.id,
    title: item.title,
    description: item.description ?? '',
    objectives: item.learningObjectives || null,
    durationMinutes: item.estimatedDurationMinutes ?? null,
    cohortId: cohort?.id ?? '',
    cohortName: cohort?.name ?? '',
    status: moduleStatusOf(item.status),
    progress: Math.round(clampPercent(item.progressPercentage)),
    sections,
    completedSections: sections.filter((section) => section.completed).length,
    materials: [...(materials ?? [])].sort((a, b) => a.displayOrder - b.displayOrder).map(toMaterial),
    materialsLocked,
    materialsUnavailable: !materialsLocked && materials === null,
  }
}

export function toFeedback(item: ApiFeedback): MenteeFeedback {
  const reviewer = item.reviewedBy ? `${item.reviewedBy.firstName} ${item.reviewedBy.lastName}`.trim() : null
  return {
    id: item.id,
    category: item.category,
    categoryLabel: feedbackCategories.find((option) => option.value === item.category)?.label ?? 'General',
    subject: item.subject,
    description: item.description,
    status: feedbackStatusOf(item.status),
    cohortId: item.cohortId ?? item.cohort?.id ?? '',
    cohortName: item.cohort?.name ?? '',
    moduleId: item.trainingModuleId ?? item.trainingModule?.id ?? '',
    moduleTitle: item.trainingModule?.title ?? '',
    sentAt: item.createdAt,
    reply: item.response,
    repliedBy: reviewer,
    repliedAt: item.reviewedAt,
  }
}

function placeHeaders(placeId?: string | null): Record<string, string> | undefined {
  return placeId ? { 'x-organization-assignment-id': placeId } : undefined
}

function getReport(placeId?: string | null): Promise<ApiMenteeReport> {
  const headers = placeHeaders(placeId)
  return requestData<ApiMenteeReport>('/emonc/reports/mentee/me?limit=100', headers ? { headers } : undefined)
}

export async function getCohortHistory(placeId?: string | null): Promise<MenteeCohort[]> {
  return cohortsOf(await getReport(placeId))
}

export async function getMenteeOverview(): Promise<MenteeOverview> {
  return toOverview(await requestData<ApiDashboard>('/emonc/mentees/me/dashboard'))
}

function getLearning(): Promise<ApiLearning> {
  return requestData<ApiLearning>('/emonc/mentees/me/learning')
}

async function getModuleMaterials(item: ApiLearningModule): Promise<ApiSectionMaterial[] | null> {
  const open = [...item.sections].sort((a, b) => a.displayOrder - b.displayOrder).find((section) => section.isUnlocked)
  if (!open) return []
  const result = await requestData<{ materials: ApiSectionMaterial[] }>(
    `/emonc/mentees/me/learning/sections/${encodeURIComponent(open.id)}/materials`,
  )
  return result.materials
}

export async function getMenteeModules(): Promise<MenteeModule[]> {
  const [learning, progress] = await Promise.all([
    getLearning(),
    requestData<ApiProgressRecord[]>('/emonc/progress/mentees').catch(() => [] as ApiProgressRecord[]),
  ])
  const progressByAssignment = new Map(progress.map((record) => [record.assignmentId, record.id]))
  const materials = await Promise.allSettled(learning.modules.map(getModuleMaterials))
  return learning.modules.map((item, index) => {
    const result = materials[index]
    return toModule(
      item,
      learning.cohort,
      progressByAssignment.get(item.assignmentId) ?? null,
      result.status === 'fulfilled' ? result.value : null,
    )
  })
}

export async function getMenteeTraining(): Promise<{ cohorts: MenteeCohort[]; modules: MenteeModule[] }> {
  const learning = await getLearning()
  return {
    cohorts: learning.cohort ? [{ id: learning.cohort.id, name: learning.cohort.name, status: 'Active' }] : [],
    modules: learning.modules.map((item) => toModule(item, learning.cohort, null, [])),
  }
}

export async function getMenteeAssessments(): Promise<MenteeAssessment[]> {
  return (await getMenteeOverview()).assessments
}

export async function getMenteeSessions(): Promise<MenteeSession[]> {
  return (await getMenteeOverview()).sessions
}

export async function getMenteeResources(): Promise<MenteeResource[]> {
  const modules = await getMenteeModules()
  return modules.flatMap((module) => [
    ...module.sections.map((section, index) => ({
      id: `section:${section.id}`,
      title: section.title,
      description: `Section ${index + 1}`,
      type: 'Slides' as const,
      moduleTitle: module.title,
      hasFile: true,
      fileName: `${section.title.replace(/[\\/:*?"<>|]+/g, '-').trim()}.pdf`,
      externalUrl: null,
      duration: null,
      section: {
        id: section.id,
        progressId: module.progressId,
        locked: section.locked,
        completed: section.completed,
      },
    })),
    ...module.materials.map((material) => ({
      id: material.id,
      title: material.title,
      description: material.description,
      type: material.type,
      moduleTitle: module.title,
      hasFile: material.hasFile,
      fileName: material.fileName,
      externalUrl: material.externalUrl,
      duration: material.duration,
    })),
  ])
}

export async function getMenteeFeedback(): Promise<MenteeFeedback[]> {
  return (await requestData<ApiFeedback[]>('/emonc/feedback/mine')).map(toFeedback)
}

export async function markMaterialDone(
  progressId: string,
  materialId: string,
  videoSeconds?: number | null,
): Promise<void> {
  const body = videoSeconds ? { isCompleted: true, lastPositionSeconds: videoSeconds } : { isCompleted: true }
  await requestData(
    `/emonc/progress/${encodeURIComponent(progressId)}/materials/${encodeURIComponent(materialId)}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
}

export interface NewFeedback {
  category: FeedbackCategory
  subject: string
  description: string
  cohortId: string
  trainingModuleId: string
}

export async function sendFeedback(feedback: NewFeedback): Promise<MenteeFeedback> {
  return toFeedback(
    await requestData<ApiFeedback>('/emonc/feedback', { method: 'POST', body: JSON.stringify(feedback) }),
  )
}

export async function updateFeedback(id: string, changes: NewFeedback): Promise<MenteeFeedback> {
  return toFeedback(
    await requestData<ApiFeedback>(`/emonc/feedback/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    }),
  )
}

export interface QuizQuestion {
  id: string
  text: string
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE'
  options: string[]
  points: number
}

export interface QuizAttempt {
  attemptId: string
  attemptNumber: number
  title: string
  passMark: number
  questions: QuizQuestion[]
}

export interface QuizResult {
  score: number
  passMark: number
  passed: boolean
  message: string
}

interface ApiQuizStart {
  attempt: { id: string; attemptNumber: number }
  assessment: { title: string; passMark: number | string }
  questions: {
    id: string
    questionText: string
    type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE'
    options: string[] | null
    points: number
    displayOrder: number
  }[]
}

function toQuiz(data: ApiQuizStart): QuizAttempt {
  return {
    attemptId: data.attempt.id,
    attemptNumber: data.attempt.attemptNumber,
    title: data.assessment.title,
    passMark: Number(data.assessment.passMark),
    questions: [...data.questions]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((question) => ({
        id: question.id,
        text: question.questionText,
        type: question.type,
        options: question.type === 'TRUE_FALSE' ? ['TRUE', 'FALSE'] : (question.options ?? []),
        points: question.points,
      })),
  }
}

export async function startQuiz(assessment: MenteeAssessment): Promise<QuizAttempt> {
  return toQuiz(
    await requestData<ApiQuizStart>(
      `/emonc/assessments/${encodeURIComponent(assessment.id)}/attempts?assignmentId=${encodeURIComponent(assessment.assignmentId)}`,
      { method: 'POST' },
    ),
  )
}

export async function submitQuiz(attemptId: string, answers: Record<string, string>): Promise<QuizResult> {
  const result = await requestData<{ score: number; passMark: number; passed: boolean; message: string }>(
    `/emonc/assessments/attempts/${encodeURIComponent(attemptId)}/submit`,
    {
      method: 'POST',
      body: JSON.stringify({
        answers: Object.entries(answers).map(([questionId, answer]) => ({ questionId, answer })),
      }),
    },
  )
  return { score: Number(result.score), passMark: Number(result.passMark), passed: result.passed, message: result.message }
}

export async function requestFile(path: string, extraHeaders?: Record<string, string>): Promise<Blob> {
  const send = () => {
    const headers = new Headers({ ...extraHeaders, Accept: 'application/octet-stream' })
    const token = getAccessToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    return fetch(`${BACKEND_URL}${path}`, { method: 'GET', headers })
  }

  let response = await send()
  if (response.status === 401) {
    if (!(await refreshAccessToken())) {
      endSessionHere()
      throw new AuthError(401, 'Your session has expired. Please sign in again.')
    }
    response = await send()
  }

  if (!response.ok) {
    let message = `The file could not be downloaded (${response.status}).`
    try {
      const body = (await response.json()) as { message?: string | string[] }
      if (typeof body.message === 'string') message = body.message
      else if (Array.isArray(body.message)) message = body.message.join(', ')
    } catch {
      // Keep the status message when the reply is not JSON.
    }
    throw new AuthError(response.status, message)
  }
  return response.blob()
}

export async function downloadSectionPdf(sectionId: string, progressId: string): Promise<Blob | null> {
  try {
    return await requestFile(
      `/emonc/module-sections/${encodeURIComponent(sectionId)}/pdf/download?progressId=${encodeURIComponent(progressId)}`,
    )
  } catch (err) {
    if (err instanceof AuthError && err.status === 404) return null
    throw err
  }
}

export async function completeSectionContent(progressId: string, sectionId: string): Promise<void> {
  await requestData(
    `/emonc/progress/${encodeURIComponent(progressId)}/sections/${encodeURIComponent(sectionId)}/content-complete`,
    { method: 'PATCH' },
  )
}

export function downloadMaterialFile(materialId: string): Promise<Blob> {
  return requestFile(`/emonc/learning-materials/${encodeURIComponent(materialId)}/download`)
}

export function downloadMyReport(placeId?: string | null): Promise<Blob> {
  return requestFile('/emonc/reports/mentee/me/pdf', placeHeaders(placeId))
}

export function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName || 'download'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
