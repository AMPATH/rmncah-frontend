
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { capPercentages } from '../../../services/percent.ts'

export interface CountyFacilityRecord {
  facility: {
    id: string
    name: string
    mflCode: string | null
    level: string | null
    isActive: boolean
  }
  totalCohorts: number
  activeCohorts: number
  completedCohorts: number
  totalMentees: number
  activeMentees: number
  completedMentees: number
  averageProgressPercentage: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
}

export interface CountyFacilitiesResponse {
  generatedAt: string
  county: {
    id: string
    name: string
    code: string | null
  }
  facilities: CountyFacilityRecord[]
}

export const countyFacilitiesApi = {
  async getFacilities(
    countyAssignmentId: string,
  ): Promise<CountyFacilitiesResponse> {
    const response = await backendRequest<CountyFacilitiesResponse>(
      '/emonc/reports/county/facilities',
      {
        headers: {
          'x-organization-assignment-id': countyAssignmentId,
        },
      },
    )

    if (
      !response.data ||
      !Array.isArray(response.data.facilities)
    ) {
      throw new Error(
        'The county facilities report returned an invalid response.',
      )
    }

    return capPercentages(response.data)
  },
}
