
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import type { AuthUser } from '../../../../../app/auth/services/authApi.ts'

import type { MentorCohort } from '../types/mentor.types.ts'
import { averageOf, toPercent } from './progressSummary.ts'

interface ApiCohort {
  id: string
  name: string
  description: string | null
  startDate: string | null
  endDate: string | null
  status: string
  facility?: {
    id?: string
    name: string | null
  } | null
  memberships?: {
    menteeId: string
    status: string
  }[] | null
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

function toMentorCohort(cohort: ApiCohort): MentorCohort {
  const statusMap: Record<string, string> = {
    DRAFT: 'Draft',
    ACTIVE: 'Active',
    PAUSED: 'Paused',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
  }

  const statusKey = cohort.status.trim().toUpperCase()

  return {
    id: cohort.id,
    name: cohort.name,
    description: cohort.description,
    facility: cohort.facility?.name ?? null,
    status: statusMap[statusKey] ?? 'Unknown',
    startDate: cohort.startDate,
    endDate: cohort.endDate,
    menteesCount: Array.isArray(cohort.memberships)
      ? cohort.memberships.filter(
          (membership) => membership.status.trim().toUpperCase() === 'ACTIVE',
        ).length
      : null,
    progress: null,
    completedCount: null,
    inProgressCount: null,
    needsSupportCount: null,
    trainingModules: null,
    nextSession: null,
  }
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

export interface MyCohort extends MentorCohort {
  // The average progress of each mentee in the cohort, by mentee id.
  progressByMentee: Record<string, number | null>
}

interface ApiProgressRecord {
  menteeId: string
  progressPercentage: number | string | null
  assignment?: { cohort?: { id?: string } | null } | null
}

const LEFT_COHORT = ['REMOVED', 'TRANSFERRED']

// The Mentor's cohorts with their progress. The averages are worked out from the
// progress records, because the averages in the backend reports are 100 times too high.
export async function getMyCohortsWithProgress(assignmentId: string): Promise<MyCohort[]> {
  const init = { headers: { 'x-organization-assignment-id': assignmentId } }
  const [cohorts, records] = await Promise.all([
    requestData<ApiCohort[]>('/emonc/cohorts/mine', init),
    // The cohorts are still useful when the progress cannot be loaded.
    requestData<ApiProgressRecord[]>('/emonc/progress/mentor', init).catch(() => []),
  ])

  return cohorts.map((cohort) => {
    const members = new Set(
      (cohort.memberships ?? [])
        .filter((membership) => !LEFT_COHORT.includes(membership.status.toUpperCase()))
        .map((membership) => membership.menteeId),
    )
    const own = records.filter((record) => record.assignment?.cohort?.id === cohort.id && members.has(record.menteeId))
    const average = (list: ApiProgressRecord[]) => averageOf(list.map((record) => toPercent(record.progressPercentage)))

    return {
      ...toMentorCohort(cohort),
      progress: average(own),
      progressByMentee: Object.fromEntries(
        [...members].map((id) => [id, average(own.filter((record) => record.menteeId === id))]),
      ),
    }
  })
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

export type CohortChanges = Pick<CreateCohortPayload, 'name' | 'description' | 'startDate' | 'endDate'>

// Change the name, description or dates of a cohort.
export function updateCohort(cohortId: string, changes: CohortChanges, assignmentId: string) {
  return requestData<ApiCohort>(`/emonc/cohorts/${encodeURIComponent(cohortId)}`, {
    method: 'PATCH',
    headers: {
      'x-organization-assignment-id': assignmentId,
    },
    body: JSON.stringify(changes),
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
