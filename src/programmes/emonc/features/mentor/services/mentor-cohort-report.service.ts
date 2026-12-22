
import { backendRequest } from '../../../../../app/auth/services/authApi'
import { capPercentages } from '../../../services/percent.ts'

export interface MentorCohortReportSummary {
  totalMentees: number
  activeMentees: number
  completedMentees: number
  pausedMentees: number
  transferredMentees: number
  removedMentees: number
  totalModules: number
  totalProgressRecords: number
  averageProgressPercentage: number | null
  completedModules: number
  inProgressModules: number
  notStartedModules: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
}

export interface MentorCohortReportCohort {
  id: string
  name: string
  description: string | null
  status: string
  startDate: string
  endDate: string
  createdAt: string
}

export interface MentorCohortReportListItem {
  cohort: MentorCohortReportCohort
  summary: MentorCohortReportSummary
}

export interface MentorCohortReportsResponse {
  generatedAt: string
  metadata: unknown
  mentorId: string
  summary: {
    totalCohorts: number
    activeCohorts: number
    completedCohorts: number
    totalMentees: number
    totalModules: number
    completedModules: number
    totalAssessmentAttempts: number
    passedAttempts: number
    failedAttempts: number
  }
  cohorts: MentorCohortReportListItem[]
}

export interface MentorCohortReportFacility {
  id: string
  name: string
  mflCode: string
  level: string
  isActive: boolean
}

export interface MentorCohortReportModule {
  id: string
  title: string
  description: string | null
  status: string
}

export interface MentorCohortReportAssignedModule {
  assignmentId: string
  assignedAt: string
  module: MentorCohortReportModule
}

export interface MentorCohortReportAssessmentAttempt {
  id: string
  assessmentId: string
  title: string | null
  type: string | null
  attemptNumber: number
  score: number | string | null
  passMark: number | string | null
  status: string
  startedAt: string | null
  submittedAt: string | null
}

export interface MentorCohortReportMenteeModule {
  progressId: string
  assignmentId: string
  module: MentorCohortReportModule | null
  progressPercentage: number
  status: string
  startedAt: string | null
  completedAt: string | null
  assessments: MentorCohortReportAssessmentAttempt[]
}

export interface MentorCohortReportMentee {
  id: string
  firstName: string
  lastName: string
  fullName: string
  email: string
  phoneNumber: string | null
  accountStatus: string
  membership: {
    id: string
    status: string
    assignedAt: string
    completedAt: string | null
    pausedAt: string | null
    resumedAt: string | null
    transferredAt: string | null
    removedAt: string | null
  }
  summary: {
    totalModules: number
    completedModules: number
    inProgressModules: number
    notStartedModules: number
    averageProgressPercentage: number | null
    totalAssessmentAttempts: number
    passedAttempts: number
    failedAttempts: number
  }
  modules: MentorCohortReportMenteeModule[]
}

export interface MentorCohortReport {
  generatedAt: string
  metadata: unknown
  cohort: MentorCohortReportCohort
  facility: MentorCohortReportFacility | null
  summary: MentorCohortReportSummary
  assignedModules: MentorCohortReportAssignedModule[]
  mentees: MentorCohortReportMentee[]
}

async function requestReport<T>(
  path: string,
  assignmentId: string,
): Promise<T> {
  const response = await backendRequest<T>(path, {
    headers: {
      'x-organization-assignment-id': assignmentId,
    },
  })

  return capPercentages(response.data)
}

export function getMentorCohortReports(
  assignmentId: string,
): Promise<MentorCohortReportsResponse> {
  return requestReport<MentorCohortReportsResponse>(
    '/emonc/reports/mentor/cohorts',
    assignmentId,
  )
}

export function getMentorCohortReport(
  cohortId: string,
  assignmentId: string,
): Promise<MentorCohortReport> {
  return requestReport<MentorCohortReport>(
    `/emonc/reports/mentor/cohorts/${encodeURIComponent(cohortId)}`,
    assignmentId,
  )
}
