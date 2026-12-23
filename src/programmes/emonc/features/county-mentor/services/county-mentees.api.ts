import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { capPercentages } from '../../../services/percent.ts'

export interface CountyMenteeAssessment {
  id: string
  assessmentId: string
  title: string
  type: string
  attemptNumber: number
  score: number | null
  passMark: number | null
  status: string
  startedAt: string | null
  submittedAt: string | null
}

export interface CountyMenteeModule {
  progressId: string
  assignmentId: string
  module: {
    id: string
    title: string
    description: string | null
    status: string
  } | null
  progressPercentage: number
  status: string
  startedAt: string | null
  completedAt: string | null
  assessments: CountyMenteeAssessment[]
}

export interface CountyMenteeRecord {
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
    assignedAt: string | null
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
    averageProgressPercentage: number
    totalAssessmentAttempts: number
    passedAttempts: number
    failedAttempts: number
  }
  modules: CountyMenteeModule[]
  cohort: {
    id: string
    name: string
    description: string | null
    status: string
    startDate: string | null
    endDate: string | null
    createdAt: string
  }
  facility: {
    id: string
    name: string
    mflCode: string | null
    level: string | null
    isActive: boolean
  } | null
}

export interface CountyMenteesResponse {
  generatedAt: string
  county: {
    id: string
    name: string
    code: string | null
  }
  mentees: CountyMenteeRecord[]
}

export const countyMenteesApi = {
  async getMentees(
    countyAssignmentId: string,
  ): Promise<CountyMenteesResponse> {
    const response = await backendRequest<CountyMenteesResponse>(
      '/emonc/reports/county/mentees',
      {
        headers: {
          'x-organization-assignment-id': countyAssignmentId,
        },
      },
    )

    if (
      !response.data ||
      !Array.isArray(response.data.mentees)
    ) {
      throw new Error(
        'The county mentee report returned an invalid response.',
      )
    }

    return capPercentages(response.data)
  },
}
