import { requestData } from './mentee.service.ts'

// Support requests: problems a mentee reports, which the county mentor
// follows up. The backend calls them challenges.

export type SupportCategory =
  | 'TRAINING'
  | 'MENTORSHIP'
  | 'LEARNING_MATERIALS'
  | 'FACILITY'
  | 'EQUIPMENT'
  | 'ORGANIZATION'
  | 'TECHNICAL'
  | 'OTHER'

export type SupportPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'

type ApiSupportStatus =
  | 'REPORTED'
  | 'UNDER_REVIEW'
  | 'ACKNOWLEDGED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REJECTED'

interface ApiSupportRequest {
  id: string
  facilityId: string
  cohortId: string | null
  trainingModuleId: string | null
  category: SupportCategory
  title: string
  description: string
  priority: SupportPriority
  status: ApiSupportStatus
  reviewedAt: string | null
  reviewNotes: string | null
  resolutionSummary: string | null
  resolvedAt: string | null
  createdAt: string
  facility?: { id: string; name: string } | null
  cohort?: { id: string; name: string } | null
  trainingModule?: { id: string; title: string } | null
}

export type SupportStatus = 'Waiting' | 'Being looked at' | 'In progress' | 'Resolved' | 'Closed' | 'Not taken up'
export type SupportStage = 'waiting' | 'open' | 'done'

export interface SupportRequest {
  id: string
  title: string
  description: string
  category: SupportCategory
  categoryLabel: string
  priority: SupportPriority
  status: SupportStatus
  stage: SupportStage
  // Only requests nobody has picked up yet can be changed.
  editable: boolean
  facilityId: string
  facilityName: string
  cohortId: string
  cohortName: string
  moduleId: string
  moduleTitle: string
  reportedAt: string
  reviewedAt: string | null
  reviewNotes: string | null
  resolvedAt: string | null
  resolution: string | null
}

export interface NewSupportRequest {
  facilityId: string
  cohortId?: string
  trainingModuleId?: string
  category: SupportCategory
  priority: SupportPriority
  title: string
  description: string
}

export const supportCategories: { value: SupportCategory; label: string }[] = [
  { value: 'TRAINING', label: 'Training' },
  { value: 'MENTORSHIP', label: 'Mentorship' },
  { value: 'LEARNING_MATERIALS', label: 'Learning materials' },
  { value: 'FACILITY', label: 'Facility' },
  { value: 'EQUIPMENT', label: 'Equipment' },
  { value: 'ORGANIZATION', label: 'Organisation' },
  { value: 'TECHNICAL', label: 'Technical' },
  { value: 'OTHER', label: 'Other' },
]

export const supportPriorities: { value: SupportPriority; label: string }[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
]

const statuses: Record<ApiSupportStatus, { status: SupportStatus; stage: SupportStage }> = {
  REPORTED: { status: 'Waiting', stage: 'waiting' },
  UNDER_REVIEW: { status: 'Being looked at', stage: 'open' },
  ACKNOWLEDGED: { status: 'Being looked at', stage: 'open' },
  IN_PROGRESS: { status: 'In progress', stage: 'open' },
  RESOLVED: { status: 'Resolved', stage: 'done' },
  CLOSED: { status: 'Closed', stage: 'done' },
  REJECTED: { status: 'Not taken up', stage: 'done' },
}

export function toSupportRequest(item: ApiSupportRequest): SupportRequest {
  const { status, stage } = statuses[item.status] ?? statuses.REPORTED
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    category: item.category,
    categoryLabel: supportCategories.find((option) => option.value === item.category)?.label ?? 'Other',
    priority: item.priority,
    status,
    stage,
    editable: item.status === 'REPORTED',
    facilityId: item.facilityId,
    facilityName: item.facility?.name ?? '',
    cohortId: item.cohortId ?? '',
    cohortName: item.cohort?.name ?? '',
    moduleId: item.trainingModuleId ?? '',
    moduleTitle: item.trainingModule?.title ?? '',
    reportedAt: item.createdAt,
    reviewedAt: item.reviewedAt,
    reviewNotes: item.reviewNotes,
    resolvedAt: item.resolvedAt,
    resolution: item.resolutionSummary,
  }
}

export async function getSupportRequests(): Promise<SupportRequest[]> {
  return (await requestData<ApiSupportRequest[]>('/emonc/challenges/mine')).map(toSupportRequest)
}

export async function sendSupportRequest(request: NewSupportRequest): Promise<SupportRequest> {
  return toSupportRequest(
    await requestData<ApiSupportRequest>('/emonc/challenges', { method: 'POST', body: JSON.stringify(request) }),
  )
}

export async function updateSupportRequest(id: string, request: NewSupportRequest): Promise<SupportRequest> {
  return toSupportRequest(
    await requestData<ApiSupportRequest>(`/emonc/challenges/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(request),
    }),
  )
}

// ---------------------------------------------------------------------------
// Tasks: follow-up work a county mentor gives the mentee on a request
// ---------------------------------------------------------------------------

type ApiTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'SUBMITTED_FOR_REVIEW' | 'NEEDS_REVISION' | 'COMPLETED' | 'CANCELLED'

interface ApiTask {
  id: string
  challengeId: string
  title: string
  description: string
  expectedOutcome: string | null
  dueDate: string
  status: ApiTaskStatus
  completionNotes: string | null
  reviewNotes: string | null
  submittedAt: string | null
  challenge?: { id: string; title: string } | null
  createdBy?: { firstName: string; lastName: string } | null
}

export type TaskStatus = 'To do' | 'In progress' | 'Sent for review' | 'Needs changes' | 'Done' | 'Cancelled'

export interface SupportTask {
  id: string
  requestId: string
  requestTitle: string
  title: string
  description: string
  expectedOutcome: string | null
  dueDate: string
  status: TaskStatus
  // The mentee can send it for review in these states.
  canSubmit: boolean
  // Past its due date and not finished.
  overdue: boolean
  givenBy: string | null
  completionNotes: string | null
  reviewNotes: string | null
}

const taskStatuses: Record<ApiTaskStatus, TaskStatus> = {
  PENDING: 'To do',
  IN_PROGRESS: 'In progress',
  SUBMITTED_FOR_REVIEW: 'Sent for review',
  NEEDS_REVISION: 'Needs changes',
  COMPLETED: 'Done',
  CANCELLED: 'Cancelled',
}

const submittable: ApiTaskStatus[] = ['PENDING', 'IN_PROGRESS', 'NEEDS_REVISION']

export function toSupportTask(item: ApiTask, today = new Date()): SupportTask {
  const todayText = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const canSubmit = submittable.includes(item.status)
  return {
    id: item.id,
    requestId: item.challengeId,
    requestTitle: item.challenge?.title ?? '',
    title: item.title,
    description: item.description,
    expectedOutcome: item.expectedOutcome,
    dueDate: item.dueDate,
    status: taskStatuses[item.status] ?? 'To do',
    canSubmit,
    overdue: canSubmit && item.dueDate.slice(0, 10) < todayText,
    givenBy: item.createdBy ? `${item.createdBy.firstName} ${item.createdBy.lastName}`.trim() : null,
    completionNotes: item.completionNotes,
    reviewNotes: item.reviewNotes,
  }
}

export async function getSupportTasks(): Promise<SupportTask[]> {
  return (await requestData<ApiTask[]>('/emonc/challenges/actions/assigned-to-me')).map((item) => toSupportTask(item))
}

// Sends a task for the county mentor to check, with what was done.
export async function submitSupportTask(id: string, completionNotes: string): Promise<SupportTask> {
  return toSupportTask(
    await requestData<ApiTask>(`/emonc/challenges/actions/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ completionNotes }),
    }),
  )
}
