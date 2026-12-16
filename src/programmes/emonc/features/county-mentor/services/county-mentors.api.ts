
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

export interface CountyMentorRecord {
  mentor: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  totalCohorts: number
  activeCohorts: number
  completedCohorts: number
  totalMentees: number
  activeMentees: number
  completedMentees: number
  totalAssessmentAttempts: number
  passedAttempts: number
  failedAttempts: number
}

export interface CountyMentorsResponse {
  generatedAt: string
  county: {
    id: string
    name: string
    code: string | null
  }
  mentors: CountyMentorRecord[]
}

export const countyMentorsApi = {
  async getMentors(
    countyAssignmentId: string,
  ): Promise<CountyMentorsResponse> {
    const response = await backendRequest<CountyMentorsResponse>(
      '/emonc/reports/county/mentors',
      {
        headers: {
          'x-organization-assignment-id': countyAssignmentId,
        },
      },
    )

    if (
      !response.data ||
      !Array.isArray(response.data.mentors)
    ) {
      throw new Error(
        'The county mentor report returned an invalid response.',
      )
    }

    return response.data
  },
}
