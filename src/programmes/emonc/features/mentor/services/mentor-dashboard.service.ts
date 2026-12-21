import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

interface ApiMembership {
  menteeId: string
  status: string
}

interface ApiCohort {
  id: string
  name: string
  status: string
  facility?: {
    id?: string
    name?: string
  } | null
  memberships?: ApiMembership[]
}

interface ApiProgress {
  id: string
  menteeId: string
  assignmentId: string
  progressPercentage: number
  status: 'not_started' | 'in_progress' | 'completed'
  assignment?: {
    cohort?: {
      id: string
    }
  }
}

interface ApiModuleAssignment {
  id: string
  cohortId: string
  trainingModule?: {
    id?: string
    title?: string
    name?: string
  }
}

interface ApiTrainingSession {
  id: string
  assignmentId: string
  title: string
  trainingType: 'THEORY' | 'PRACTICAL' | 'COMBINED'
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  venue: string | null
  status:
    | 'PLANNED'
    | 'IN_PROGRESS'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'POSTPONED'
}

export interface MentorDashboardStatistic {
  id: string
  label: string
  value: number | null
  description: string
}

export interface MentorDashboardCohort {
  id: string
  name: string
  status: string
  facility: string | null
  menteesCount: number | null
  completedCount: number | null
  inProgressCount: number | null
  progress: number | null
}

export interface MentorDashboardSession {
  id: string
  title: string
  cohort: string
  facility: string | null
  date: string
  time: string
  sessionType: 'Theory' | 'Practical' | 'Combined'
  location: string | null
}

export interface MentorDashboardData {
  statistics: MentorDashboardStatistic[]
  cohorts: MentorDashboardCohort[]
  upcomingSessions: MentorDashboardSession[]
  progressAvailable: boolean
  membershipsAvailable: boolean
  sessionsAvailable: boolean
  sessionErrors: number
}

async function requestData<T>(path: string): Promise<T> {
  const response = await backendRequest<T>(path)
  return response.data
}

function isActive(status: string): boolean {
  return status.trim().toLowerCase() === 'active'
}

function formatCohortStatus(status: string): string {
  const normalized = status.trim().toLowerCase()

  if (!normalized) {
    return 'Unknown'
  }

  return normalized.charAt(0).toUpperCase() + normalized.slice(1)
}

function getActiveMenteeCount(cohorts: ApiCohort[]): number | null {
  if (cohorts.some((cohort) => !Array.isArray(cohort.memberships))) {
    return null
  }

  const menteeIds = new Set<string>()

  for (const cohort of cohorts) {
    for (const membership of cohort.memberships ?? []) {
      if (isActive(membership.status) && membership.menteeId) {
        menteeIds.add(membership.menteeId)
      }
    }
  }

  return menteeIds.size
}

function getCohortProgress(
  cohortId: string,
  records: ApiProgress[],
): {
  progress: number | null
  completedCount: number
  inProgressCount: number
} {
  const cohortRecords = records.filter(
    (record) => record.assignment?.cohort?.id === cohortId,
  )

  if (cohortRecords.length === 0) {
    return {
      progress: null,
      completedCount: 0,
      inProgressCount: 0,
    }
  }

  const menteeProgress = new Map<string, ApiProgress[]>()

  for (const record of cohortRecords) {
    if (!record.menteeId) {
      continue
    }

    const menteeRecords = menteeProgress.get(record.menteeId) ?? []
    menteeRecords.push(record)
    menteeProgress.set(record.menteeId, menteeRecords)
  }

  const menteeAverages: number[] = []
  let completedCount = 0
  let inProgressCount = 0

  for (const menteeRecords of menteeProgress.values()) {
    const percentages = menteeRecords
      .filter(
        (record) =>
          typeof record.progressPercentage === 'number' &&
          Number.isFinite(record.progressPercentage) &&
          record.progressPercentage >= 0 &&
          record.progressPercentage <= 100,
      )
      .map((record) => record.progressPercentage)

    if (percentages.length > 0) {
      const average =
        percentages.reduce((total, value) => total + value, 0) /
        percentages.length

      menteeAverages.push(average)
    }

    if (menteeRecords.some((record) => record.status === 'completed')) {
      completedCount += 1
    } else if (
      menteeRecords.some((record) => record.status === 'in_progress')
    ) {
      inProgressCount += 1
    }
  }

  const progress =
    menteeAverages.length > 0
      ? Math.round(
          menteeAverages.reduce((total, value) => total + value, 0) /
            menteeAverages.length,
        )
      : null

  return {
    progress,
    completedCount,
    inProgressCount,
  }
}

function toSession(
  session: ApiTrainingSession,
  cohort: ApiCohort,
): MentorDashboardSession {
  const sessionTypes = {
    THEORY: 'Theory',
    PRACTICAL: 'Practical',
    COMBINED: 'Combined',
  } as const

  return {
    id: session.id,
    title: session.title,
    cohort: cohort.name,
    facility: cohort.facility?.name ?? null,
    date: session.startDate,
    time: session.startTime,
    sessionType: sessionTypes[session.trainingType],
    location: session.venue,
  }
}

function isUpcoming(session: ApiTrainingSession): boolean {
  if (
    session.status !== 'PLANNED' &&
    session.status !== 'IN_PROGRESS'
  ) {
    return false
  }

  const start = new Date(`${session.startDate}T${session.startTime}`)

  return !Number.isNaN(start.getTime()) && start.getTime() >= Date.now()
}

export async function getMentorDashboardData(): Promise<MentorDashboardData> {
  const cohorts = await requestData<ApiCohort[]>('/emonc/cohorts/mine')

  const activeCohorts = cohorts.filter((cohort) =>
    isActive(cohort.status),
  )

  const progressResult = await Promise.allSettled([
    backendRequest<ApiProgress[]>('/emonc/progress/mentor'),
  ]).then((results) => results[0])

  const progressAvailable =
    progressResult.status === 'fulfilled' &&
    Array.isArray(progressResult.value.data)

  const progressRecords =
    progressAvailable && progressResult.status === 'fulfilled'
      ? progressResult.value.data
      : []

  const assignmentsResults = await Promise.allSettled(
    cohorts.map((cohort) =>
      requestData<ApiModuleAssignment[]>(
        `/emonc/cohort-module-assignments/${cohort.id}/modules`,
      ),
    ),
  )

  const assignments: Array<{
    cohort: ApiCohort
    assignment: ApiModuleAssignment
  }> = []

  let sessionErrors = 0

  assignmentsResults.forEach((result, index) => {
    if (result.status === 'rejected') {
      sessionErrors += 1
      return
    }

    for (const assignment of result.value) {
      assignments.push({
        cohort: cohorts[index],
        assignment,
      })
    }
  })

  const sessionResults = await Promise.allSettled(
    assignments.map(({ assignment }) =>
      requestData<ApiTrainingSession[]>(
        `/emonc/training-sessions/assignments/${assignment.id}`,
      ),
    ),
  )

  const upcomingSessions: MentorDashboardSession[] = []

  sessionResults.forEach((result, index) => {
    if (result.status === 'rejected') {
      sessionErrors += 1
      return
    }

    const { cohort } = assignments[index]

    for (const session of result.value) {
      if (isUpcoming(session)) {
        upcomingSessions.push(toSession(session, cohort))
      }
    }
  })

  upcomingSessions.sort((first, second) => {
    const firstDate = new Date(`${first.date}T${first.time}`).getTime()
    const secondDate = new Date(`${second.date}T${second.time}`).getTime()

    return firstDate - secondDate
  })

  const cohortsWithProgress = cohorts.map((cohort) => {
    const cohortProgress = getCohortProgress(
      cohort.id,
      progressAvailable ? progressRecords : [],
    )

    const activeMenteeIds = Array.isArray(cohort.memberships)
      ? new Set(
          cohort.memberships
            .filter(
              (membership) =>
                isActive(membership.status) && membership.menteeId,
            )
            .map((membership) => membership.menteeId),
        )
      : null

    return {
      id: cohort.id,
      name: cohort.name,
      status: formatCohortStatus(cohort.status),
      facility: cohort.facility?.name ?? null,
      menteesCount: activeMenteeIds?.size ?? null,
      completedCount: progressAvailable
        ? cohortProgress.completedCount
        : null,
      inProgressCount: progressAvailable
        ? cohortProgress.inProgressCount
        : null,
      progress: progressAvailable
        ? cohortProgress.progress
        : null,
    }
  })

  const allProgressValues = cohortsWithProgress
    .map((cohort) => cohort.progress)
    .filter((value): value is number => value !== null)

  const averageProgress =
    allProgressValues.length > 0
      ? Math.round(
          allProgressValues.reduce((total, value) => total + value, 0) /
            allProgressValues.length,
        )
      : null

  const membershipsAvailable = cohorts.every((cohort) =>
    Array.isArray(cohort.memberships),
  )

  const sessionsAvailable = sessionErrors === 0

  return {
    statistics: [
      {
        id: 'active-cohorts',
        label: 'Active cohorts',
        value: activeCohorts.length,
        description: 'Active cohorts assigned to you',
      },
      {
        id: 'assigned-mentees',
        label: 'Assigned mentees',
        value: getActiveMenteeCount(cohorts),
        description: 'Distinct active mentees across all your cohorts',
      },
      {
        id: 'learning-progress',
        label: 'Learning progress',
        value: progressAvailable ? averageProgress : null,
        description: 'Average learning progress across your cohorts',
      },
      {
        id: 'upcoming-sessions',
        label: 'Upcoming sessions',
        value: sessionsAvailable ? upcomingSessions.length : null,
        description: 'Scheduled sessions across all your cohorts',
      },
    ],
    cohorts: cohortsWithProgress,
    upcomingSessions,
    progressAvailable,
    membershipsAvailable,
    sessionsAvailable,
    sessionErrors,
  }
}