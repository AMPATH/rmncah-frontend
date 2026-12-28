
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

export interface CountyMentorRecord {
  mentor: {
    id: string
    firstName: string
    lastName: string
    email: string
    // The account was deactivated, so the backend sends only the id.
    isDeactivated: boolean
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

type ApiMentor = { id: string } & Partial<CountyMentorRecord['mentor']>

interface ApiCountyMentorsResponse extends Omit<CountyMentorsResponse, 'mentors'> {
  mentors: (Omit<CountyMentorRecord, 'mentor'> & { mentor: ApiMentor })[]
}

// The backend leaves out the name and email of a deactivated mentor who still has cohorts.
function readMentor(mentor: ApiMentor): CountyMentorRecord['mentor'] {
  const isDeactivated = !mentor.firstName && !mentor.lastName && !mentor.email

  return {
    id: mentor.id,
    firstName: isDeactivated ? 'Deactivated' : mentor.firstName ?? '',
    lastName: isDeactivated ? 'mentor' : mentor.lastName ?? '',
    email: mentor.email ?? '',
    isDeactivated,
  }
}

export const countyMentorsApi = {
  async getMentors(
    countyAssignmentId: string,
  ): Promise<CountyMentorsResponse> {
    const response = await backendRequest<ApiCountyMentorsResponse>(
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

    return {
      ...response.data,
      mentors: response.data.mentors.map((record) => ({
        ...record,
        mentor: readMentor(record.mentor),
      })),
    }
  },
}
