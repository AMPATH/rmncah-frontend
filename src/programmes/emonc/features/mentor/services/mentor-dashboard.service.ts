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
  return status.toLowerCase() === 'active'
}

function getActiveMenteeCount(
  cohorts: ApiCohort[],
): number | null {
  if (cohorts.some((cohort) => !Array.isArray(cohort.memberships))) {
    return null
  }

  const menteeIds = new Set<string>()

  for (const cohort of cohorts) {
    if (!cohort.memberships) continue

    for (const membership of cohort.memberships) {
      if (isActive(membership.status)) {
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

  // First calculate each mentee's average across their assigned modules.
  // Then average the mentees, so those with more module assignments
  // do not carry disproportionate weight.
  const menteeProgress = new Map<string, number[]>()

  for (const record of cohortRecords) {
    const percentage = Number(record.progressPercentage)

    if (!Number.isFinite(percentage)) continue

    const values = menteeProgress.get(record.menteeId) ?? []
    values.push(percentage)
    menteeProgress.set(record.menteeId, values)
  }

  const menteeAverages = Array.from(menteeProgress.values()).map(
    (values) =>
      values.reduce((total, value) => total + value, 0) / values.length,
  )

  const progress =
    menteeAverages.length > 0
      ? Math.round(
          menteeAverages.reduce((total, value) => total + value, 0) /
            menteeAverages.length,
        )
      : null

  return {
    progress,
    completedCount: cohortRecords.filter(
      (record) => record.status === 'completed',
    ).length,
    inProgressCount: cohortRecords.filter(
      (record) => record.status === 'in_progress',
    ).length,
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
  // The cohort endpoint is the source of the mentor's cohort scope.
  const cohorts = await requestData<ApiCohort[]>('/emonc/cohorts/mine')

  const activeCohorts = cohorts.filter((cohort) =>
    isActive(cohort.status),
  )

  const [progressResult, assignmentsResults] = await Promise.all([
    Promise.allSettled([
      Promise.resolve().then(() =>
        backendRequest<ApiProgress[]>('/emonc/progress/mentor'),
      ),
    ]).then((results) => results[0]),
    Promise.allSettled(
      activeCohorts.map((cohort) =>
        requestData<ApiModuleAssignment[]>(
          `/emonc/cohort-module-assignments/${cohort.id}/modules`,
        ),
      ),
    ),
  ])

  const progressAvailable =
    progressResult.status === 'fulfilled' &&
    Array.isArray(progressResult.value.data)

  const progressRecords =
    progressAvailable && progressResult.status === 'fulfilled'
      ? progressResult.value.data
      : []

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
        cohort: activeCohorts[index],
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

  upcomingSessions.sort((a, b) => {
    const first = new Date(`${a.date}T${a.time}`).getTime()
    const second = new Date(`${b.date}T${b.time}`).getTime()
    return first - second
  })

  const cohortsWithProgress = activeCohorts.map((cohort) => {
    const cohortProgress = getCohortProgress(
      cohort.id,
      progressAvailable ? progressRecords : [],
    )

    return {
      id: cohort.id,
      name: cohort.name,
      facility: cohort.facility?.name ?? null,
      menteesCount: Array.isArray(cohort.memberships)
        ? new Set(
            cohort.memberships
              .filter((membership) => isActive(membership.status))
              .map((membership) => membership.menteeId),
          ).size
        : null,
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

  const membershipsAvailable = activeCohorts.every(
    (cohort) => Array.isArray(cohort.memberships),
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
        value: getActiveMenteeCount(activeCohorts),
        description: 'Distinct active mentees in your cohorts',
      },
      {
        id: 'learning-progress',
        label: 'Learning progress',
        value: progressAvailable ? averageProgress : null,
        description: 'Average cohort learning progress',
      },
      {
        id: 'upcoming-sessions',
        label: 'Upcoming sessions',
        value: sessionsAvailable ? upcomingSessions.length : null,
        description: 'Scheduled sessions in your active cohorts',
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
