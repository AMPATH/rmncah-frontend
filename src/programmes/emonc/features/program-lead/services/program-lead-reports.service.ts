import {
  AuthError,
  backendRequest,
  endSessionHere,
  refreshAccessToken,
} from '../../../../../app/auth/services/authApi.ts'

import { getAccessToken } from '../../../../../app/auth/services/authSession.ts'

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? '/backend'

export interface ReportMetadata {
  [key: string]: unknown
}

export interface ReportEnvelope<T> {
  generatedAt: string
  metadata: ReportMetadata
  [key: string]: unknown
  data?: T
}

export interface ProgramReportSummary {
  totalCounties: number
  totalFacilities: number
  totalCohorts: number
  totalMentors: number
  totalMentees: number
  activeMentees: number
  completedMentees: number
  totalMenteeMemberships: number
  totalModules: number
  completedModules: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
  averageProgressPercentage: number
}

export interface ProgramCountyReport {
  countyId: string
  countyName: string
  countyCode: string | null
  totalFacilities: number
  totalCohorts: number
  totalMentors: number
  totalMenteeMemberships: number
  activeMentees: number
  completedMentees: number
  totalModules: number
  completedModules: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
  averageProgressPercentage: number
}

export interface ProgramFacilityReport {
  facilityId: string
  facilityName: string
  mflCode: string | null
  facilityLevel: string | null
  isActive: boolean
  countyId: string
  countyName: string
  totalCohorts: number
  totalMentees: number
  activeMentees: number
  completedMentees: number
  totalModules: number
  completedModules: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
  averageProgressPercentage: number
}

export interface ProgramMentorReport {
  mentorId: string
  firstName: string
  lastName: string
  fullName: string
  email: string
  totalCohorts: number
  totalMentees: number
  totalModules: number
  completedModules: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
  averageProgressPercentage: number
}

export interface ProgramMenteeReport {
  menteeId: string
  firstName: string
  lastName: string
  fullName: string
  email: string
  totalCohortMemberships: number
  totalModules: number
  completedModules: number
  inProgressModules: number
  notStartedModules: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
  averageProgressPercentage: number
}

export interface ProgramModuleReport {
  moduleId: string
  title: string
  description: string | null
  status: string
  totalProgressRecords: number
  completedProgressRecords: number
  inProgressRecords: number
  notStartedRecords: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
  averageProgressPercentage: number
}

export interface ProgramDashboardReport {
  generatedAt: string
  metadata: ReportMetadata
  summary: ProgramReportSummary
}

export interface ProgramCountyReports {
  generatedAt: string
  metadata: ReportMetadata
  counties: ProgramCountyReport[]
}

export interface ProgramFacilityReports {
  generatedAt: string
  metadata: ReportMetadata
  facilities: ProgramFacilityReport[]
}

export interface ProgramMentorReports {
  generatedAt: string
  metadata: ReportMetadata
  mentors: ProgramMentorReport[]
}

export interface ProgramMenteeReports {
  generatedAt: string
  metadata: ReportMetadata
  mentees: ProgramMenteeReport[]
}

export interface ProgramModuleReports {
  generatedAt: string
  metadata: ReportMetadata
  modules: ProgramModuleReport[]
}

export interface ReportDateFilters {
  startDate?: string
  endDate?: string
}

export interface ReportBreakdown {
  status?: string
  category?: string
  priority?: string
  county?: string
  facility?: string
  cohortId?: string
  module?: string
  count: number
}

export interface ReportTrend {
  date: string
  count: number
}

export interface FeedbackReport {
  summary: {
    totalFeedback: number
    reviewedFeedback: number
    pendingReview: number
    reviewRatePercentage: number
  }
  breakdowns: {
    byStatus: ReportBreakdown[]
    byCategory: ReportBreakdown[]
    byCounty: ReportBreakdown[]
    byFacility: ReportBreakdown[]
    byCohort: ReportBreakdown[]
    byModule: ReportBreakdown[]
  }
  trend: ReportTrend[]
}

export interface ChallengesReport {
  summary: {
    totalChallenges: number
    reviewedChallenges: number
    pendingReview: number
    resolvedChallenges: number
    unresolvedChallenges: number
    reviewRatePercentage: number
    resolutionRatePercentage: number
  }
  breakdowns: {
    byStatus: ReportBreakdown[]
    byCategory: ReportBreakdown[]
    byPriority: ReportBreakdown[]
    byCounty: ReportBreakdown[]
    byFacility: ReportBreakdown[]
    byCohort: ReportBreakdown[]
    byModule: ReportBreakdown[]
  }
  trend: ReportTrend[]
}

export interface ChallengeActionsReport {
  summary: {
    totalActions: number
    submittedActions: number
    verifiedActions: number
    pendingVerification: number
    overdueActions: number
    unsubmittedActions: number
  }
  breakdowns: {
    byStatus: ReportBreakdown[]
  }
}

export interface ProgramFeedbackReport {
  generatedAt: string
  metadata: ReportMetadata
  feedback: FeedbackReport
}

export interface ProgramChallengesReport {
  generatedAt: string
  metadata: ReportMetadata
  challenges: ChallengesReport
  challengeActions: ChallengeActionsReport
}

export interface ProgramFeedbackChallengesReport {
  generatedAt: string
  metadata: ReportMetadata
  scope: 'PROGRAMME'
  summary: {
    totalFeedback: number
    totalChallenges: number
    totalChallengeActions: number
    pendingFeedbackReview: number
    pendingChallengeReview: number
    unresolvedChallenges: number
    overdueChallengeActions: number
  }
  feedback: FeedbackReport
  challenges: ChallengesReport
  challengeActions: ChallengeActionsReport
}

export type ProgramReportExportType = 'performance' | 'feedback-challenges'
export type ProgramReportExportFormat = 'pdf' | 'xlsx'

export interface DownloadedProgramReport {
  blob: Blob
  fileName: string
  contentType: string
}

function validateAssignmentId(assignmentId: string): void {
  if (!assignmentId?.trim()) {
    throw new Error(
      'A valid EmONC Program Lead organization assignment is required to access reports.',
    )
  }
}

async function requestData<T>(
  path: string,
  assignmentId: string,
): Promise<T> {
  validateAssignmentId(assignmentId)

  const response = await backendRequest<T>(path, {
    headers: {
      'x-organization-assignment-id': assignmentId,
    },
  })

  return response.data
}

function buildDateQuery(filters: ReportDateFilters = {}): string {
  const params = new URLSearchParams()

  if (filters.startDate) {
    params.set('startDate', filters.startDate)
  }

  if (filters.endDate) {
    params.set('endDate', filters.endDate)
  }

  const query = params.toString()
  return query ? `?${query}` : ''
}

export function getProgramLeadReportDashboard(
  assignmentId: string,
): Promise<ProgramDashboardReport> {
  return requestData('/emonc/reports/program/dashboard', assignmentId)
}

export function getProgramLeadCountyReport(
  assignmentId: string,
): Promise<ProgramCountyReports> {
  return requestData('/emonc/reports/program/counties', assignmentId)
}

export function getProgramLeadFacilityReport(
  assignmentId: string,
): Promise<ProgramFacilityReports> {
  return requestData('/emonc/reports/program/facilities', assignmentId)
}

export function getProgramLeadMentorReport(
  assignmentId: string,
): Promise<ProgramMentorReports> {
  return requestData('/emonc/reports/program/mentors', assignmentId)
}

export function getProgramLeadMenteeReport(
  assignmentId: string,
): Promise<ProgramMenteeReports> {
  return requestData('/emonc/reports/program/mentees', assignmentId)
}

export function getProgramLeadModuleReport(
  assignmentId: string,
): Promise<ProgramModuleReports> {
  return requestData('/emonc/reports/program/modules', assignmentId)
}

export function getProgramLeadFeedbackReport(
  assignmentId: string,
  filters: ReportDateFilters = {},
): Promise<ProgramFeedbackReport> {
  return requestData(
    `/emonc/reports/feedback/program${buildDateQuery(filters)}`,
    assignmentId,
  )
}

export function getProgramLeadChallengesReport(
  assignmentId: string,
  filters: ReportDateFilters = {},
): Promise<ProgramChallengesReport> {
  return requestData(
    `/emonc/reports/challenges/program${buildDateQuery(filters)}`,
    assignmentId,
  )
}

export function getProgramLeadFeedbackChallengesReport(
  assignmentId: string,
  filters: ReportDateFilters = {},
): Promise<ProgramFeedbackChallengesReport> {
  return requestData(
    `/emonc/reports/feedback-challenges/program${buildDateQuery(filters)}`,
    assignmentId,
  )
}

async function getDownloadErrorMessage(
  response: Response,
): Promise<string> {
  try {
    const body = await response.json() as {
      message?: string | string[]
      details?: string[]
    }

    if (Array.isArray(body.details) && body.details.length > 0) {
      return body.details.join(', ')
    }

    if (Array.isArray(body.message)) {
      return body.message.join(', ')
    }

    if (typeof body.message === 'string') {
      return body.message
    }
  } catch {
    // Fall through to the HTTP status message.
  }

  return `The report could not be downloaded (${response.status}).`
}

function getResponseFileName(
  contentDisposition: string | null,
  fallback: string,
): string {
  if (!contentDisposition) return fallback

  const encodedMatch = contentDisposition.match(
    /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i,
  )

  if (encodedMatch?.[1]) {
    const encoded = encodedMatch[1].trim().replace(/^["']|["']$/g, '')

    try {
      return decodeURIComponent(encoded)
    } catch {
      // Try the standard filename parameter.
    }
  }

  const standardMatch = contentDisposition.match(
    /filename\s*=\s*"?([^";]+)"?/i,
  )

  return standardMatch?.[1]?.trim() || fallback
}

function getExportConfiguration(
  type: ProgramReportExportType,
  format: ProgramReportExportFormat,
  filters: ReportDateFilters,
): { path: string; fileName: string; contentType: string } {
  const isPdf = format === 'pdf'

  if (type === 'performance') {
    return {
      path: `/emonc/reports/program/${isPdf ? 'pdf' : 'export'}`,
      fileName: `emonc-program-report.${format}`,
      contentType: isPdf
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }
  }

  return {
    path: `/emonc/reports/feedback-challenges/program/${isPdf ? 'pdf' : 'export'}${buildDateQuery(filters)}`,
    fileName: `emonc-program-feedback-challenges-report.${format}`,
    contentType: isPdf
      ? 'application/pdf'
      : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }
}

async function requestReportFile(
  path: string,
  fileName: string,
  expectedContentType: string,
  assignmentId: string,
): Promise<DownloadedProgramReport> {
  validateAssignmentId(assignmentId)

  const makeRequest = () => {
    const headers = new Headers({
      Accept: expectedContentType,
      'x-organization-assignment-id': assignmentId,
    })

    const token = getAccessToken()

    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    return fetch(`${BACKEND_URL}${path}`, {
      method: 'GET',
      headers,
    })
  }

  let response = await makeRequest()

  if (response.status === 401) {
    const refreshed = await refreshAccessToken()

    if (!refreshed) {
      endSessionHere()

      throw new AuthError(
        401,
        'Your session has expired. Please sign in again.',
      )
    }

    response = await makeRequest()
  }

  if (!response.ok) {
    throw new AuthError(
      response.status,
      await getDownloadErrorMessage(response),
    )
  }

  const actualContentType = (
    response.headers.get('content-type') ?? ''
  ).split(';')[0].trim().toLowerCase()

  if (actualContentType !== expectedContentType) {
    throw new Error(
      `The server returned an unexpected file type (${actualContentType || 'unknown'}). The report was not downloaded.`,
    )
  }

  const bytes = new Uint8Array(await response.arrayBuffer())

  if (bytes.length === 0) {
    throw new Error('The downloaded report is empty.')
  }

  return {
    blob: new Blob([bytes], { type: expectedContentType }),
    fileName: getResponseFileName(
      response.headers.get('content-disposition'),
      fileName,
    ),
    contentType: expectedContentType,
  }
}

export function downloadProgramLeadReport(
  type: ProgramReportExportType,
  format: ProgramReportExportFormat,
  assignmentId: string,
  filters: ReportDateFilters = {},
): Promise<DownloadedProgramReport> {
  validateAssignmentId(assignmentId)

  const configuration = getExportConfiguration(type, format, filters)

  return requestReportFile(
    configuration.path,
    configuration.fileName,
    configuration.contentType,
    assignmentId,
  )
}
