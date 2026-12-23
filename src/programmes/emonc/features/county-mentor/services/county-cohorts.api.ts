import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { capPercentages } from '../../../services/percent.ts'

export interface CountyCohortSummary {
  totalCohorts: number
  activeCohorts: number
  completedCohorts: number
  totalFacilities: number
  activeFacilities: number
  totalMentors: number
  totalMentees: number
  activeMentees: number
  completedMentees: number
  totalModules: number
  completedModules: number
  inProgressModules: number
  notStartedModules: number
  averageProgressPercentage: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
}

export interface CountyCohortSummaryResponse {
  generatedAt: string
  county: {
    id: string
    name: string
    code: string | null
  }
  summary: CountyCohortSummary
}

export const countyCohortsApi = {
  async getSummary(
    countyAssignmentId: string,
  ): Promise<CountyCohortSummaryResponse> {
    const response =
      await backendRequest<CountyCohortSummaryResponse>(
        '/emonc/reports/county/summary',
        {
          headers: {
            'x-organization-assignment-id': countyAssignmentId,
          },
        },
      )

    const data = response.data

    if (
      !data ||
      !data.county ||
      !data.summary ||
      typeof data.summary.totalCohorts !== 'number' ||
      typeof data.summary.activeCohorts !== 'number' ||
      typeof data.summary.completedCohorts !== 'number'
    ) {
      throw new Error(
        'The county cohort summary returned an invalid response.',
      )
    }

    return capPercentages(data)
  },
}