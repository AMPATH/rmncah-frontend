
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

import type {
  MentorApiLearningPlan,
  MentorApiLearningPlanModule,
  MentorApiLearningPlanSession,
  MentorApiLearningPlanStatus,
  MentorApiLearningSessionStatus,
  MentorApiLearningSessionType,
} from '../types/mentor.types.ts'

interface ApiCohort {
  id: string
  name: string
  description?: string | null
  startDate?: string | null
  endDate?: string | null
  status: string
  facility?: {
    id?: string
    name?: string
  } | null
  memberships?: Array<{
    menteeId: string
    status: string
  }>
}

interface ApiModuleAssignment {
  id: string
  cohortId: string
  assignedAt?: string
  trainingModule?: {
    id: string
    title: string
    description?: string | null
    sections?: Array<{
      id: string
      title?: string
      displayOrder?: number
    }>
  } | null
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
  description?: string | null
  notes?: string | null
  status:
    | 'PLANNED'
    | 'IN_PROGRESS'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'POSTPONED'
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

export interface MentorLearningPlansResult {
  plans: MentorApiLearningPlan[]
  progressAvailable: boolean
  warnings: string[]
}

async function requestData<T>(
  path: string,
  assignmentId: string,
): Promise<T> {
  const response = await backendRequest<T>(path, {
    headers: {
      'x-organization-assignment-id': assignmentId,
    },
  })

  return response.data
}

function mapCohortStatus(status: string): MentorApiLearningPlanStatus {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
      return 'In Progress'
    case 'COMPLETED':
      return 'Completed'
    case 'PAUSED':
      return 'Paused'
    case 'CANCELLED':
      return 'Cancelled'
    case 'DRAFT':
    default:
      return 'Not Started'
  }
}

function mapSessionStatus(
  status: ApiTrainingSession['status'],
): MentorApiLearningSessionStatus {
  switch (status) {
    case 'PLANNED':
      return 'Scheduled'
    case 'IN_PROGRESS':
      return 'In Progress'
    case 'COMPLETED':
      return 'Completed'
    case 'POSTPONED':
      return 'Postponed'
    case 'CANCELLED':
      return 'Cancelled'
  }
}

function mapSessionType(
  type: ApiTrainingSession['trainingType'],
): MentorApiLearningSessionType {
  switch (type) {
    case 'THEORY':
      return 'Theory'
    case 'PRACTICAL':
      return 'Practical'
    case 'COMBINED':
      return 'Combined'
  }
}

function mapModule(
  assignment: ApiModuleAssignment,
): MentorApiLearningPlanModule {
  const module = assignment.trainingModule

  return {
    id: module?.id ?? assignment.id,
    title: module?.title ?? 'Untitled training module',
    description: module?.description ?? '',
    sectionsCount: Array.isArray(module?.sections)
      ? module.sections.length
      : 0,
  }
}

function mapSession(
  session: ApiTrainingSession,
  moduleTitle: string,
): MentorApiLearningPlanSession {
  return {
    id: session.id,
    title: session.title,
    moduleTitle,
    sessionType: mapSessionType(session.trainingType),
    scheduledDate: session.startDate,
    startTime: session.startTime,
    endTime: session.endTime,
    location: session.venue,
    status: mapSessionStatus(session.status),
  }
}

function getCohortProgress(
  cohortId: string,
  records: ApiProgress[],
): {
  average: number | null
  menteesCount: number
  recordsCount: number
} {
  const cohortRecords = records.filter(
    (record) => record.assignment?.cohort?.id === cohortId,
  )

  const menteeValues = new Map<string, number[]>()

  for (const record of cohortRecords) {
    const percentage = Number(record.progressPercentage)

    if (!Number.isFinite(percentage)) continue

    const values = menteeValues.get(record.menteeId) ?? []
    values.push(percentage)
    menteeValues.set(record.menteeId, values)
  }

  const menteeAverages = Array.from(menteeValues.values()).map(
    (values) =>
      values.reduce((total, value) => total + value, 0) / values.length,
  )

  const average =
    menteeAverages.length > 0
      ? Math.round(
          menteeAverages.reduce((total, value) => total + value, 0) /
            menteeAverages.length,
        )
      : null

  return {
    average,
    menteesCount: menteeValues.size,
    recordsCount: cohortRecords.length,
  }
}

function getActiveMenteeCount(cohort: ApiCohort): number | null {
  if (!Array.isArray(cohort.memberships)) return null

  return new Set(
    cohort.memberships
      .filter(
        (membership) =>
          membership.status.toUpperCase() === 'ACTIVE',
      )
      .map((membership) => membership.menteeId),
  ).size
}

export async function getMentorLearningPlans(
  assignmentId: string,
): Promise<MentorLearningPlansResult> {
  if (!assignmentId.trim()) {
    throw new Error(
      'Your EmONC mentor assignment is unavailable. Learning plans cannot be loaded.',
    )
  }

  const cohorts = await requestData<ApiCohort[]>(
    '/emonc/cohorts/mine',
    assignmentId,
  )

  if (!Array.isArray(cohorts)) {
    throw new Error('The cohorts endpoint returned an invalid response.')
  }

  const warnings: string[] = []

  const [assignmentResults, progressResult] = await Promise.all([
    Promise.allSettled(
      cohorts.map((cohort) =>
        requestData<ApiModuleAssignment[]>(
          `/emonc/cohort-module-assignments/${cohort.id}/modules`,
          assignmentId,
        ),
      ),
    ),
    requestData<ApiProgress[]>(
      '/emonc/progress/mentor',
      assignmentId,
    ).then(
      (value) => ({
        status: 'fulfilled' as const,
        value,
      }),
      (reason: unknown) => ({
        status: 'rejected' as const,
        reason,
      }),
    ),
  ])

  const progressAvailable =
    progressResult.status === 'fulfilled' &&
    Array.isArray(progressResult.value)

  const progressRecords =
    progressAvailable && progressResult.status === 'fulfilled'
      ? progressResult.value
      : []

  if (!progressAvailable) {
    warnings.push(
      'Learner progress could not be loaded. Progress figures are unavailable.',
    )
  }

  const assignmentGroups = new Map<
    string,
    {
      assignments: ApiModuleAssignment[]
      available: boolean
    }
  >()

  assignmentResults.forEach((result, index) => {
    const cohort = cohorts[index]

    if (result.status === 'rejected' || !Array.isArray(result.value)) {
      assignmentGroups.set(cohort.id, {
        assignments: [],
        available: false,
      })

      warnings.push(
        `Assigned modules could not be loaded for cohort "${cohort.name}".`,
      )
      return
    }

    assignmentGroups.set(cohort.id, {
      assignments: result.value,
      available: true,
    })
  })

  const allAssignments = cohorts.flatMap((cohort) => {
    const group = assignmentGroups.get(cohort.id)

    return (group?.assignments ?? []).map((assignment) => ({
      cohort,
      assignment,
    }))
  })

  const sessionResults = await Promise.allSettled(
    allAssignments.map(({ assignment }) =>
      requestData<ApiTrainingSession[]>(
        `/emonc/training-sessions/assignments/${assignment.id}`,
        assignmentId,
      ),
    ),
  )

  const sessionsByCohort = new Map<
    string,
    MentorApiLearningPlanSession[]
  >()

  const sessionsAvailability = new Map<string, boolean>()

  cohorts.forEach((cohort) => {
    sessionsByCohort.set(cohort.id, [])
    sessionsAvailability.set(cohort.id, true)
  })

  sessionResults.forEach((result, index) => {
    const { cohort, assignment } = allAssignments[index]

    if (result.status === 'rejected' || !Array.isArray(result.value)) {
      sessionsAvailability.set(cohort.id, false)

      warnings.push(
        `Training sessions could not be loaded for "${assignment.trainingModule?.title ?? 'an assigned module'}" in cohort "${cohort.name}".`,
      )
      return
    }

    const moduleTitle =
      assignment.trainingModule?.title ?? 'Training module'

    const currentSessions = sessionsByCohort.get(cohort.id) ?? []

    currentSessions.push(
      ...result.value.map((session) =>
        mapSession(session, moduleTitle),
      ),
    )

    sessionsByCohort.set(cohort.id, currentSessions)
  })

  const plans = cohorts.map((cohort): MentorApiLearningPlan => {
    const assignmentGroup = assignmentGroups.get(cohort.id)
    const assignments = assignmentGroup?.assignments ?? []

    const progress = progressAvailable
      ? getCohortProgress(cohort.id, progressRecords)
      : {
          average: null,
          menteesCount: 0,
          recordsCount: 0,
        }

    const sessions = sessionsByCohort.get(cohort.id) ?? []

    sessions.sort((a, b) => {
      const first = new Date(
        `${a.scheduledDate}T${a.startTime}`,
      ).getTime()

      const second = new Date(
        `${b.scheduledDate}T${b.startTime}`,
      ).getTime()

      return first - second
    })

    return {
      id: cohort.id,
      title: `${cohort.name} Learning Plan`,
      cohortId: cohort.id,
      cohortName: cohort.name,
      facility: cohort.facility?.name ?? 'Not available',
      startDate: cohort.startDate ?? '',
      endDate: cohort.endDate ?? '',
      status: mapCohortStatus(cohort.status),
      description:
        cohort.description ??
        'Curriculum assignments and training sessions for this cohort.',
      modules: assignments.map(mapModule),
      sessions,
      averageMenteeProgress: progressAvailable
        ? progress.average
        : null,
      menteesCount: getActiveMenteeCount(cohort),
      progressRecordsCount: progress.recordsCount,
      modulesAvailable: assignmentGroup?.available ?? false,
      sessionsAvailable:
        sessionsAvailability.get(cohort.id) ?? true,
    }
  })

  return {
    plans,
    progressAvailable,
    warnings: [...new Set(warnings)],
  }
}
