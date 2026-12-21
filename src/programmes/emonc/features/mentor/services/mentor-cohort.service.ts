
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import type { AuthUser } from '../../../../../app/auth/services/authApi.ts'

import type { MentorCohort } from '../types/mentor.types.ts'

interface ApiCohort {
  id: string
  name: string
  description: string | null
  startDate: string
  endDate: string
  status: string
  facility?: {
    id?: string
    name: string
  }
  memberships?: {
    menteeId: string
    status: string
  }[]
}

export interface Mentee {
  id: string
  firstName: string
  lastName: string
  email: string
}

export interface CohortMember {
  menteeId: string
  mentee: Mentee
}

export interface CreateCohortPayload {
  name: string
  description?: string
  facilityId: string
  mentorId: string
  startDate: string
  endDate: string
}

async function requestData<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await backendRequest<T>(path, init)
  return response.data
}

// Progress is not provided by this endpoint yet, so it is left at 0.
function toMentorCohort(cohort: ApiCohort): MentorCohort {
  const status = cohort.status.toLowerCase()

  return {
    id: cohort.id,
    name: cohort.name,
    description: cohort.description ?? '',
    facility: cohort.facility?.name ?? 'Unknown facility',
    status: status.charAt(0).toUpperCase() + status.slice(1),
    startDate: cohort.startDate,
    endDate: cohort.endDate,
    menteesCount:
      cohort.memberships?.filter(
        (membership) => membership.status.toLowerCase() === 'active',
      ).length ?? 0,
    progress: 0,
    completedCount: 0,
    inProgressCount: 0,
    needsSupportCount: 0,
    trainingModules: [],
  } as unknown as MentorCohort
}

// Retrieve cohorts for the authenticated Mentor assignment.
export async function getMyCohorts(
  assignmentId: string,
): Promise<MentorCohort[]> {
  const cohorts = await requestData<ApiCohort[]>('/emonc/cohorts/mine', {
    headers: {
      'x-organization-assignment-id': assignmentId,
    },
  })

  return cohorts.map(toMentorCohort)
}

// Retrieve mentees belonging to a specific cohort and assignment.
export function getCohortMentees(
  cohortId: string,
  assignmentId: string,
) {
  return requestData<CohortMember[]>(
    `/emonc/cohorts/${encodeURIComponent(cohortId)}/mentees`,
    {
      headers: {
        'x-organization-assignment-id': assignmentId,
      },
    },
  )
}

// Retrieve mentees eligible for the authenticated Mentor assignment.
export function getEligibleMentees(assignmentId: string) {
  return requestData<Mentee[]>('/emonc/mentees/eligible', {
    headers: {
      'x-organization-assignment-id': assignmentId,
    },
  })
}

// Find the facility-level organization assignment where the user holds
// the EmONC MENTOR role.
export function findMentorAssignmentId(
  user: AuthUser | null,
): string | null {
  const place = user?.places?.find(
    (item) =>
      item.level === 'FACILITY' &&
      item.place !== null &&
      item.roles.some(
        (role) => role.code === 'MENTOR' && role.module === 'EMONC',
      ),
  )

  return place?.organizationAssignmentId ?? null
}

// Find the facility associated with the Mentor's EmONC facility assignment.
export function findMentorFacilityId(
  user: AuthUser | null,
): string | null {
  const place = user?.places?.find(
    (item) =>
      item.level === 'FACILITY' &&
      item.place !== null &&
      item.roles.some(
        (role) => role.code === 'MENTOR' && role.module === 'EMONC',
      ),
  )

  return place?.place?.id ?? null
}

// Create a cohort using the authenticated Mentor assignment.
export function createCohort(
  payload: CreateCohortPayload,
  assignmentId: string,
) {
  return requestData<ApiCohort>('/emonc/cohorts', {
    method: 'POST',
    headers: {
      'x-organization-assignment-id': assignmentId,
    },
    body: JSON.stringify(payload),
  })
}

// Add a mentee to a cohort within the authenticated assignment.
export function addMenteeToCohort(
  cohortId: string,
  menteeId: string,
  assignmentId: string,
) {
  return backendRequest(
    `/emonc/cohorts/${encodeURIComponent(cohortId)}/mentees`,
    {
      method: 'POST',
      headers: {
        'x-organization-assignment-id': assignmentId,
      },
      body: JSON.stringify({ menteeId }),
    },
  )
}

// Remove a mentee's cohort membership without deleting their account.
export function removeMenteeFromCohort(
  cohortId: string,
  menteeId: string,
  assignmentId: string,
) {
  return backendRequest(
    `/emonc/cohorts/${encodeURIComponent(cohortId)}/mentees/${encodeURIComponent(menteeId)}/remove`,
    {
      method: 'PATCH',
      headers: {
        'x-organization-assignment-id': assignmentId,
      },
    },
  )
}
