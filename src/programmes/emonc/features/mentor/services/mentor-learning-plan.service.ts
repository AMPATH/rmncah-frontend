import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

import type {
  MentorApiLearningPlan,
  MentorApiLearningPlanModule,
  MentorApiLearningPlanSession,
  MentorApiLearningPlanStatus,
  MentorApiLearningSessionStatus,
  MentorApiLearningSessionType,
  MentorPlanMentee,
} from '../types/mentor.types.ts'

import {
  averageOf,
  overallStatus,
  toPercent,
  toProgressStatus,
} from './progressSummary.ts'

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
  status: string
  mentee?: {
    firstName?: string | null
    lastName?: string | null
  } | null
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

function mapCohortStatus(
  status: string | null,
): MentorApiLearningPlanStatus | null {
  if (typeof status !== 'string' || !status.trim()) return null

  switch (status.toUpperCase()) {
    case 'DRAFT':
      return 'Draft'
    case 'ACTIVE':
      return 'Active'
    case 'PAUSED':
      return 'Paused'
    case 'COMPLETED':
      return 'Completed'
    case 'CANCELLED':
      return 'Cancelled'
    default:
      return null
  }
}

function mapSessionStatus(
  status: ApiTrainingSession['status'],
): MentorApiLearningSessionStatus {
  switch (status) {
    case 'PLANNED':
      return 'Planned'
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

function hasValidTrainingModule(
  assignment: ApiModuleAssignment | null | undefined,
): boolean {
  if (!assignment || typeof assignment !== 'object') return false

  const module = assignment.trainingModule

  return Boolean(
    module &&
      typeof module.id === 'string' &&
      module.id.trim() &&
      typeof module.title === 'string' &&
      module.title.trim(),
  )
}

function mapModule(
  assignment: ApiModuleAssignment,
  records: ApiProgress[] | null,
): MentorApiLearningPlanModule | null {
  const module = assignment.trainingModule

  if (!module || !module.id?.trim() || !module.title?.trim()) {
    return null
  }

  return {
    id: module.id,
    title: module.title,
    description: module.description ?? null,
    sectionsCount: Array.isArray(module.sections)
      ? module.sections.length
      : null,
    progress:
      records &&
      moduleProgress(
        records.filter((record) => record.assignmentId === assignment.id),
      ),
  }
}

function mapSession(
  session: ApiTrainingSession,
  cohort: ApiCohort,
  moduleTitle: string,
): MentorApiLearningPlanSession {
  return {
    id: session.id,
    title: session.title,
    moduleTitle,
    cohortId: cohort.id,
    cohortName: cohort.name,
    sessionType: mapSessionType(session.trainingType),
    scheduledDate: session.startDate.slice(0, 10),
    // Times come back as HH:MM:SS.
    startTime: session.startTime.slice(0, 5),
    endDate: session.endDate.slice(0, 10),
    endTime: session.endTime.slice(0, 5),
    location: session.venue,
    status: mapSessionStatus(session.status),
  }
}

function moduleProgress(records: ApiProgress[]) {
  return {
    averageProgress: averageOf(
      records.map((record) => toPercent(record.progressPercentage)),
    ),
    completedMentees: records.filter(
      (record) => toProgressStatus(record.status) === 'Completed',
    ).length,
    trackedMentees: records.length,
  }
}

function getActiveMenteeIds(cohort: ApiCohort): Set<string> | null {
  if (!Array.isArray(cohort.memberships)) return null

  return new Set(
    cohort.memberships
      .filter(
        (membership) =>
          membership?.menteeId?.trim() &&
          membership.status?.trim().toUpperCase() === 'ACTIVE',
      )
      .map((membership) => membership.menteeId),
  )
}

// Progress records of a cohort's active mentees. Records of removed or
// transferred mentees stay in the backend but no longer describe the cohort.
function getActiveRecords(
  cohort: ApiCohort,
  activeIds: Set<string> | null,
  records: ApiProgress[] | null,
): ApiProgress[] | null {
  if (!records || !activeIds) return null

  return records.filter(
    (record) =>
      record?.assignment?.cohort?.id === cohort.id &&
      activeIds.has(record.menteeId),
  )
}

function getPlanMentees(records: ApiProgress[]): MentorPlanMentee[] {
  const byMentee = new Map<string, ApiProgress[]>()

  for (const record of records) {
    byMentee.set(record.menteeId, [
      ...(byMentee.get(record.menteeId) ?? []),
      record,
    ])
  }

  return Array.from(byMentee, ([id, own]) => {
    const statuses = own.map((record) => toProgressStatus(record.status))
    const person = own[0].mentee

    return {
      id,
      name:
        [person?.firstName, person?.lastName].filter(Boolean).join(' ') ||
        'Name unavailable',
      averageProgress: averageOf(
        own.map((record) => toPercent(record.progressPercentage)),
      ),
      completedModules: statuses.filter((status) => status === 'Completed')
        .length,
      totalModules: own.length,
      status: overallStatus(statuses),
    }
  }).sort((a, b) => a.name.localeCompare(b.name))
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
      : null

  if (!progressAvailable) {
    warnings.push(
      'Learner progress could not be loaded. Progress figures are unavailable.',
    )
  }

  const assignmentGroups = new Map<
    string,
    {
      assignments: ApiModuleAssignment[]
      assignmentsAvailable: boolean
      modulesAvailable: boolean
    }
  >()

  assignmentResults.forEach((result, index) => {
    const cohort = cohorts[index]

    if (result.status === 'rejected' || !Array.isArray(result.value)) {
      assignmentGroups.set(cohort.id, {
        assignments: [],
        assignmentsAvailable: false,
        modulesAvailable: false,
      })

      warnings.push(
        `Assigned modules could not be loaded for cohort "${cohort.name}".`,
      )
      return
    }

    const incompleteAssignments = result.value.filter(
      (assignment) => !hasValidTrainingModule(assignment),
    )

    assignmentGroups.set(cohort.id, {
      assignments: result.value,
      assignmentsAvailable: true,
      modulesAvailable: incompleteAssignments.length === 0,
    })

    if (incompleteAssignments.length > 0) {
      warnings.push(
        `Some module assignments for cohort "${cohort.name}" have incomplete training-module information.`,
      )
    }
  })

  const allAssignments = cohorts.flatMap((cohort) => {
    const group = assignmentGroups.get(cohort.id)

    return (group?.assignments ?? [])
      .filter(hasValidTrainingModule)
      .map((assignment) => ({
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

    const group = assignmentGroups.get(cohort.id)

    sessionsAvailability.set(
      cohort.id,
      group?.assignmentsAvailable ?? false,
    )
  })

  sessionResults.forEach((result, index) => {
    const { cohort, assignment } = allAssignments[index]

    if (result.status === 'rejected' || !Array.isArray(result.value)) {
      sessionsAvailability.set(cohort.id, false)

      warnings.push(
        `Training sessions could not be loaded for "${assignment.trainingModule?.title}" in cohort "${cohort.name}".`,
      )
      return
    }

    const moduleTitle = assignment.trainingModule?.title ?? 'Unavailable module'
    const currentSessions = sessionsByCohort.get(cohort.id) ?? []

    currentSessions.push(
      ...result.value.map((session) =>
        mapSession(session, cohort, moduleTitle),
      ),
    )

    sessionsByCohort.set(cohort.id, currentSessions)
  })

  const plans = cohorts.map((cohort): MentorApiLearningPlan => {
    const assignmentGroup = assignmentGroups.get(cohort.id)
    const assignments = (assignmentGroup?.assignments ?? []).filter(
      hasValidTrainingModule,
    )

    const activeIds = getActiveMenteeIds(cohort)
    const records = getActiveRecords(cohort, activeIds, progressRecords)
    const mentees = records && getPlanMentees(records)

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
      facility: cohort.facility?.name ?? null,
      startDate: cohort.startDate ?? null,
      endDate: cohort.endDate ?? null,
      status: mapCohortStatus(cohort.status),
      description: cohort.description ?? null,
      modules: assignments
        .map((assignment) => mapModule(assignment, records))
        .filter((module): module is MentorApiLearningPlanModule =>
          module !== null,
        ),
      sessions,
      mentees,
      averageMenteeProgress: mentees
        ? averageOf(mentees.map((mentee) => mentee.averageProgress))
        : null,
      menteesCount: activeIds?.size ?? null,
      progressRecordsCount: records?.length ?? null,
      modulesAvailable: assignmentGroup?.modulesAvailable ?? false,
      sessionsAvailable:
        sessionsAvailability.get(cohort.id) ?? false,
    }
  })

  return {
    plans,
    progressAvailable,
    warnings: [...new Set(warnings)],
  }
}
