import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

// Cohort management for the mentor: cohort status, modules given to the
// cohort, training sessions and pausing or resuming mentees.

export type CohortStatusChange = 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
export type TrainingType = 'THEORY' | 'PRACTICAL' | 'COMBINED'
export type SessionStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'POSTPONED'

export interface PublishedModule {
  id: string
  title: string
}

export interface CohortModule {
  assignmentId: string
  moduleId: string
  title: string
}

export interface TrainingSession {
  id: string
  title: string
  trainingType: TrainingType
  description: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  venue: string
  notes: string
  status: SessionStatus
}

export interface SessionInput {
  title: string
  trainingType: TrainingType
  description?: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  venue?: string
  notes?: string
}

export interface CohortMemberStatus {
  menteeId: string
  name: string
  email: string
  status: string
}

type Headers = Record<string, string>

function headersFor(assignmentId: string | null): Headers | undefined {
  return assignmentId ? { 'x-organization-assignment-id': assignmentId } : undefined
}

async function request<T>(path: string, init: RequestInit = {}, assignmentId: string | null = null): Promise<T> {
  const response = await backendRequest<T>(path, {
    ...init,
    headers: { ...headersFor(assignmentId), ...(init.headers as Headers | undefined) },
  })
  return response.data
}

function rows<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (value && typeof value === 'object') {
    const inner = (value as { data?: unknown; items?: unknown }).data ?? (value as { items?: unknown }).items
    if (Array.isArray(inner)) return inner as T[]
  }
  return []
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

// Times come back as HH:MM:SS; the form works with HH:MM.
function shortTime(value: unknown): string {
  return text(value).slice(0, 5)
}

function dateOnly(value: unknown): string {
  return text(value).slice(0, 10)
}

// ---- Cohort status ----

export function changeCohortStatus(cohortId: string, status: CohortStatusChange, assignmentId: string | null) {
  return request<unknown>(
    `/emonc/cohorts/${encodeURIComponent(cohortId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    assignmentId,
  )
}

// ---- Modules given to the cohort ----

export async function getPublishedModules(assignmentId: string | null): Promise<PublishedModule[]> {
  const data = await request<unknown>('/emonc/cohort-module-assignments/published-modules', {}, assignmentId)
  return rows<{ id: string; title?: string }>(data).map((item) => ({ id: item.id, title: text(item.title) || 'Untitled module' }))
}

interface ApiAssignment {
  id: string
  trainingModuleId?: string
  trainingModule?: { id?: string; title?: string } | null
}

export async function getCohortModules(cohortId: string, assignmentId: string | null): Promise<CohortModule[]> {
  const data = await request<unknown>(
    `/emonc/cohort-module-assignments/${encodeURIComponent(cohortId)}/modules`,
    {},
    assignmentId,
  )
  return rows<ApiAssignment>(data).map((item) => ({
    assignmentId: item.id,
    moduleId: item.trainingModule?.id ?? item.trainingModuleId ?? '',
    title: text(item.trainingModule?.title) || 'Untitled module',
  }))
}

export function giveModuleToCohort(cohortId: string, trainingModuleId: string, assignmentId: string | null) {
  return request<unknown>(
    `/emonc/cohort-module-assignments/${encodeURIComponent(cohortId)}/modules`,
    { method: 'POST', body: JSON.stringify({ trainingModuleId }) },
    assignmentId,
  )
}

export function removeModuleFromCohort(cohortId: string, moduleAssignmentId: string, assignmentId: string | null) {
  return request<unknown>(
    `/emonc/cohort-module-assignments/${encodeURIComponent(cohortId)}/modules/${encodeURIComponent(moduleAssignmentId)}`,
    { method: 'DELETE' },
    assignmentId,
  )
}

// ---- Training sessions ----

interface ApiSession {
  id: string
  title?: string
  trainingType?: TrainingType
  description?: string | null
  startDate?: string
  startTime?: string
  endDate?: string
  endTime?: string
  venue?: string | null
  notes?: string | null
  status?: SessionStatus
}

function toSession(item: ApiSession): TrainingSession {
  return {
    id: item.id,
    title: text(item.title) || 'Untitled session',
    trainingType: item.trainingType ?? 'THEORY',
    description: text(item.description),
    startDate: dateOnly(item.startDate),
    startTime: shortTime(item.startTime),
    endDate: dateOnly(item.endDate),
    endTime: shortTime(item.endTime),
    venue: text(item.venue),
    notes: text(item.notes),
    status: item.status ?? 'PLANNED',
  }
}

export async function getModuleSessions(moduleAssignmentId: string, assignmentId: string | null): Promise<TrainingSession[]> {
  const data = await request<unknown>(
    `/emonc/training-sessions/assignments/${encodeURIComponent(moduleAssignmentId)}`,
    {},
    assignmentId,
  )
  return rows<ApiSession>(data)
    .map(toSession)
    .sort((a, b) => `${a.startDate} ${a.startTime}`.localeCompare(`${b.startDate} ${b.startTime}`))
}

function sessionBody(input: SessionInput) {
  return JSON.stringify({
    title: input.title.trim(),
    trainingType: input.trainingType,
    description: input.description?.trim() || undefined,
    startDate: input.startDate,
    startTime: input.startTime,
    endDate: input.endDate,
    endTime: input.endTime,
    venue: input.venue?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
  })
}

export function scheduleSession(moduleAssignmentId: string, input: SessionInput, assignmentId: string | null) {
  return request<unknown>(
    `/emonc/training-sessions/assignments/${encodeURIComponent(moduleAssignmentId)}`,
    { method: 'POST', body: sessionBody(input) },
    assignmentId,
  )
}

export function updateSession(sessionId: string, input: SessionInput, assignmentId: string | null) {
  return request<unknown>(
    `/emonc/training-sessions/${encodeURIComponent(sessionId)}`,
    { method: 'PATCH', body: sessionBody(input) },
    assignmentId,
  )
}

export function changeSessionStatus(sessionId: string, status: SessionStatus, assignmentId: string | null) {
  return request<unknown>(
    `/emonc/training-sessions/${encodeURIComponent(sessionId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    assignmentId,
  )
}

export function deleteSession(sessionId: string, assignmentId: string | null) {
  return request<unknown>(`/emonc/training-sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }, assignmentId)
}

// ---- Pausing and resuming mentees ----

interface ApiCohortDetail {
  memberships?: {
    menteeId?: string
    status?: string
    mentee?: { id?: string; firstName?: string; lastName?: string; email?: string } | null
  }[]
}

// All members of the cohort with their membership status (the mentee list
// only returns active members, so paused ones come from the cohort itself).
export async function getCohortMemberStatuses(cohortId: string, assignmentId: string | null): Promise<CohortMemberStatus[]> {
  const data = await request<ApiCohortDetail>(`/emonc/cohorts/${encodeURIComponent(cohortId)}`, {}, assignmentId)
  return (data?.memberships ?? []).map((membership) => ({
    menteeId: membership.menteeId ?? membership.mentee?.id ?? '',
    name: `${text(membership.mentee?.firstName)} ${text(membership.mentee?.lastName)}`.trim() || 'Unnamed mentee',
    email: text(membership.mentee?.email),
    status: text(membership.status).toUpperCase(),
  }))
}

export function pauseMentee(cohortId: string, menteeId: string, assignmentId: string | null) {
  return request<unknown>(
    `/emonc/cohorts/${encodeURIComponent(cohortId)}/mentees/${encodeURIComponent(menteeId)}/pause`,
    { method: 'PATCH' },
    assignmentId,
  )
}

export function resumeMentee(cohortId: string, menteeId: string, assignmentId: string | null) {
  return request<unknown>(
    `/emonc/cohorts/${encodeURIComponent(cohortId)}/mentees/${encodeURIComponent(menteeId)}/resume`,
    { method: 'PATCH' },
    assignmentId,
  )
}
