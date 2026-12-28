import { backendRequest } from '../../../app/auth/services/authApi.ts'
import type { AuthUser } from '../../../app/auth/services/authApi.ts'
import { requestFile } from '../features/mentee/services/mentee.service.ts'

// Shared EmONC workflow calls: mentee history, transfer reviews, challenge
// follow-up actions, mentor deactivation and report downloads.

type Headers = Record<string, string>

function headersFor(assignmentId: string | null | undefined): Headers | undefined {
  return assignmentId ? { 'x-organization-assignment-id': assignmentId } : undefined
}

async function request<T>(path: string, init: RequestInit = {}, assignmentId?: string | null): Promise<T> {
  const response = await backendRequest<T>(path, {
    ...init,
    headers: { ...headersFor(assignmentId), ...(init.headers as Headers | undefined) },
  })
  return response.data
}

function rows<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (value && typeof value === 'object') {
    const inner = (value as { data?: unknown }).data ?? (value as { items?: unknown }).items
    if (Array.isArray(inner)) return inner as T[]
  }
  return []
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function personName(person: { firstName?: string; lastName?: string } | null | undefined): string {
  return `${text(person?.firstName)} ${text(person?.lastName)}`.trim()
}

// The organisation assignment where the user holds an EmONC role, e.g. COUNTY_MENTOR_RH.
export function findEmoncAssignmentId(user: AuthUser | null, roleCode: string): string | null {
  const place = user?.places?.find((item) => item.roles.some((role) => role.code === roleCode && role.module === 'EMONC'))
  return place?.organizationAssignmentId ?? null
}

// ---- Mentee cohort history ----

export interface HistoryEntry {
  id: string
  cohortName: string
  facility: string
  mentor: string
  status: string
  assignedAt: string
  pausedAt: string
  resumedAt: string
  completedAt: string
  transferredAt: string
  removedAt: string
}

interface ApiMembership {
  id: string
  status?: string
  assignedAt?: string | null
  pausedAt?: string | null
  resumedAt?: string | null
  completedAt?: string | null
  transferredAt?: string | null
  removedAt?: string | null
  cohort?: {
    name?: string
    facility?: { name?: string } | null
    mentor?: { firstName?: string; lastName?: string } | null
  } | null
}

export async function getMenteeHistory(menteeId: string): Promise<HistoryEntry[]> {
  const data = await request<unknown>(`/emonc/cohorts/mentees/${encodeURIComponent(menteeId)}/history`)
  return rows<ApiMembership>(data).map((item) => ({
    id: item.id,
    cohortName: text(item.cohort?.name) || 'Unnamed cohort',
    facility: text(item.cohort?.facility?.name),
    mentor: personName(item.cohort?.mentor),
    status: text(item.status).toUpperCase(),
    assignedAt: text(item.assignedAt),
    pausedAt: text(item.pausedAt),
    resumedAt: text(item.resumedAt),
    completedAt: text(item.completedAt),
    transferredAt: text(item.transferredAt),
    removedAt: text(item.removedAt),
  }))
}

// ---- Mentor change (transfer) requests ----

export interface TransferRequest {
  id: string
  menteeName: string
  menteeEmail: string
  currentCohortId: string
  currentCohort: string
  currentMentor: string
  facility: string
  reason: string
  description: string
  createdAt: string
}

interface ApiTransfer {
  id: string
  reason?: string
  description?: string
  createdAt?: string
  currentCohortId?: string
  mentee?: { firstName?: string; lastName?: string; email?: string } | null
  currentCohort?: {
    id?: string
    name?: string
    mentor?: { firstName?: string; lastName?: string } | null
    facility?: { name?: string } | null
  } | null
}

export async function getCountyTransferRequests(assignmentId: string | null): Promise<TransferRequest[]> {
  const data = await request<unknown>('/emonc/cohorts/transfers/county', {}, assignmentId)
  return rows<ApiTransfer>(data).map((item) => ({
    id: item.id,
    menteeName: personName(item.mentee) || 'Unnamed mentee',
    menteeEmail: text(item.mentee?.email),
    currentCohortId: item.currentCohort?.id ?? item.currentCohortId ?? '',
    currentCohort: text(item.currentCohort?.name),
    currentMentor: personName(item.currentCohort?.mentor),
    facility: text(item.currentCohort?.facility?.name),
    reason: text(item.reason),
    description: text(item.description),
    createdAt: text(item.createdAt),
  }))
}

export interface CohortOption {
  id: string
  name: string
  facilityId: string
  facility: string
  mentorId: string
  mentor: string
  status: string
}

interface ApiCohort {
  id: string
  facilityId?: string
  mentorId?: string
  name?: string
  status?: string
  facility?: { name?: string } | null
  mentor?: { firstName?: string; lastName?: string } | null
}

// Cohorts a mentee can be moved to: running or about to start.
export async function getOpenCohorts(assignmentId: string | null): Promise<CohortOption[]> {
  const data = await request<unknown>('/emonc/cohorts', {}, assignmentId)
  return rows<ApiCohort>(data)
    .map((item) => ({
      id: item.id,
      name: text(item.name) || 'Unnamed cohort',
      facilityId: text(item.facilityId),
      facility: text(item.facility?.name),
      mentorId: text(item.mentorId),
      mentor: personName(item.mentor),
      status: text(item.status).toUpperCase(),
    }))
    .filter((item) => item.status === 'ACTIVE' || item.status === 'DRAFT')
}

export function reviewTransferRequest(
  id: string,
  decision: { status: 'APPROVED' | 'REJECTED'; approvedCohortId?: string; reviewComments?: string },
  assignmentId: string | null,
) {
  return request<unknown>(
    `/emonc/cohorts/transfers/${encodeURIComponent(id)}/review`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status: decision.status,
        approvedCohortId: decision.status === 'APPROVED' ? decision.approvedCohortId : undefined,
        reviewComments: decision.reviewComments?.trim() || undefined,
      }),
    },
    assignmentId,
  )
}

// ---- Follow-up actions on challenges ----

export interface ChallengeAction {
  id: string
  title: string
  description: string
  expectedOutcome: string
  dueDate: string
  status: string
  assignedTo: string
  submissionNotes: string
  reviewNotes: string
}

interface ApiAction {
  id: string
  title?: string
  description?: string
  expectedOutcome?: string | null
  dueDate?: string
  status?: string
  assignedTo?: { firstName?: string; lastName?: string } | null
  submissionNotes?: string | null
  completionNotes?: string | null
  reviewNotes?: string | null
}

export async function getChallengeActions(challengeId: string, assignmentId: string | null): Promise<ChallengeAction[]> {
  const data = await request<unknown>(`/emonc/challenges/actions/challenge/${encodeURIComponent(challengeId)}`, {}, assignmentId)
  return rows<ApiAction>(data).map((item) => ({
    id: item.id,
    title: text(item.title) || 'Untitled action',
    description: text(item.description),
    expectedOutcome: text(item.expectedOutcome),
    dueDate: text(item.dueDate).slice(0, 10),
    status: text(item.status).toUpperCase(),
    assignedTo: personName(item.assignedTo),
    submissionNotes: text(item.submissionNotes) || text(item.completionNotes),
    reviewNotes: text(item.reviewNotes),
  }))
}

export interface NewChallengeAction {
  challengeId: string
  assignedToId: string
  title: string
  description: string
  expectedOutcome?: string
  dueDate: string
}

export function createChallengeAction(input: NewChallengeAction, assignmentId: string | null) {
  return request<unknown>(
    '/emonc/challenges/actions',
    {
      method: 'POST',
      body: JSON.stringify({
        challengeId: input.challengeId,
        assignedToId: input.assignedToId,
        title: input.title.trim(),
        description: input.description.trim(),
        expectedOutcome: input.expectedOutcome?.trim() || undefined,
        dueDate: input.dueDate,
      }),
    },
    assignmentId,
  )
}

export function reviewChallengeAction(
  actionId: string,
  status: 'COMPLETED' | 'NEEDS_REVISION',
  reviewNotes: string,
  assignmentId: string | null,
) {
  return request<unknown>(
    `/emonc/challenges/actions/${encodeURIComponent(actionId)}/review`,
    { method: 'PATCH', body: JSON.stringify({ status, reviewNotes: reviewNotes.trim() || undefined }) },
    assignmentId,
  )
}

// ---- Mentor accounts ----

export function deactivateMentor(mentorUserId: string, assignmentId: string | null) {
  return request<unknown>(`/mentors/${encodeURIComponent(mentorUserId)}/deactivate`, { method: 'PATCH' }, assignmentId)
}

// ---- Report downloads ----

export type ReportFormat = 'pdf' | 'xlsx'

export function downloadReport(path: string, assignmentId: string | null): Promise<Blob> {
  return requestFile(path, headersFor(assignmentId))
}

// ---- County feedback and challenges report ----

export interface CountCount {
  label: string
  count: number
}

export interface FeedbackChallengesReport {
  totalFeedback: number
  pendingFeedbackReview: number
  totalChallenges: number
  pendingChallengeReview: number
  unresolvedChallenges: number
  totalChallengeActions: number
  overdueChallengeActions: number
  challengesByCategory: CountCount[]
  challengesByStatus: CountCount[]
  feedbackByStatus: CountCount[]
}

function counts(list: unknown, key: string): CountCount[] {
  return rows<Record<string, unknown>>(list).map((row) => ({
    label: text(row[key]) || 'Unspecified',
    count: Number(row.count ?? 0),
  }))
}

interface ApiFeedbackChallenges {
  summary?: Record<string, number>
  feedback?: { breakdowns?: { byStatus?: unknown } }
  challenges?: { breakdowns?: { byStatus?: unknown; byCategory?: unknown } }
}

export function dateQuery(startDate: string, endDate: string): string {
  const params = new URLSearchParams()
  if (startDate) params.set('startDate', startDate)
  if (endDate) params.set('endDate', endDate)
  const query = params.toString()
  return query ? `?${query}` : ''
}

export async function getCountyFeedbackChallenges(
  assignmentId: string | null,
  startDate = '',
  endDate = '',
): Promise<FeedbackChallengesReport> {
  const data = await request<ApiFeedbackChallenges>(
    `/emonc/reports/feedback-challenges/county${dateQuery(startDate, endDate)}`,
    {},
    assignmentId,
  )
  const summary = data?.summary ?? {}
  const number = (key: string) => Number(summary[key] ?? 0)
  return {
    totalFeedback: number('totalFeedback'),
    pendingFeedbackReview: number('pendingFeedbackReview'),
    totalChallenges: number('totalChallenges'),
    pendingChallengeReview: number('pendingChallengeReview'),
    unresolvedChallenges: number('unresolvedChallenges'),
    totalChallengeActions: number('totalChallengeActions'),
    overdueChallengeActions: number('overdueChallengeActions'),
    challengesByCategory: counts(data?.challenges?.breakdowns?.byCategory, 'category'),
    challengesByStatus: counts(data?.challenges?.breakdowns?.byStatus, 'status'),
    feedbackByStatus: counts(data?.feedback?.breakdowns?.byStatus, 'status'),
  }
}

