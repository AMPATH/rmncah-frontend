import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

import { getMentorCohortReport } from './mentor-cohort-report.service.ts'
import type { MentorCohortReport } from './mentor-cohort-report.service.ts'
import {
  averageOf,
  overallStatus,
  toPercent,
  toProgressStatus,
} from './progressSummary.ts'

// A mentee who has not started this long after joining needs attention.
export const NOT_STARTED_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

export interface ApiCohort {
  id: string
  name: string
  status: string
  facility?: { name?: string | null } | null
  memberships?: { menteeId: string; status: string }[] | null
}

export interface ApiTrainingSession {
  id: string
  title: string
  trainingType: 'THEORY' | 'PRACTICAL' | 'COMBINED'
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  venue: string | null
  status: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'POSTPONED'
}

export interface MentorDashboardCohort {
  id: string
  name: string
  status: string
  facility: string | null
  menteesCount: number | null
  // Mentees by progress; null when progress is unavailable.
  completedCount: number | null
  inProgressCount: number | null
  notStartedCount: number | null
  progress: number | null
  progressAvailable: boolean
}

export interface MentorDashboardSession {
  id: string
  title: string
  cohortId: string
  cohort: string
  // The local start time, as "2027-01-04T09:00:00".
  start: string
  sessionType: 'Theory' | 'Practical' | 'Combined'
  location: string | null
  inProgress: boolean
}

export interface MentorDashboardAttention {
  menteeId: string
  menteeName: string
  cohortName: string
  kind: 'failed' | 'not-started'
  reason: string
  // When the attempt failed, or when the wait to start began.
  since: number
}

export interface MentorDashboardActivity {
  id: string
  menteeId: string
  menteeName: string
  kind: 'passed' | 'failed' | 'completed'
  text: string
  date: string
}

export interface MentorDashboardData {
  activeCohorts: number
  menteesCount: number | null
  averageProgress: number | null
  cohorts: MentorDashboardCohort[]
  sessions: MentorDashboardSession[]
  attention: MentorDashboardAttention[]
  activity: MentorDashboardActivity[]
  // False when some cohorts are missing from the figures.
  progressAvailable: boolean
  sessionsAvailable: boolean
  warnings: string[]
}

// What was loaded for one cohort; null marks a part that failed.
export interface CohortSource {
  cohort: ApiCohort
  report: MentorCohortReport | null
  sessions: ApiTrainingSession[] | null
}

const SESSION_TYPES = {
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  COMBINED: 'Combined',
} as const

function is(status: string | null | undefined, expected: string): boolean {
  return status?.trim().toUpperCase() === expected
}

// Completed and cancelled cohorts are final, so nothing is planned in them.
function isOpen(cohort: ApiCohort): boolean {
  return is(cohort.status, 'ACTIVE') || is(cohort.status, 'DRAFT')
}

function timeOf(value: string | null | undefined): number | null {
  if (!value) return null
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? null : time
}

function activeMenteeIds(cohort: ApiCohort): string[] | null {
  if (!Array.isArray(cohort.memberships)) return null
  return [
    ...new Set(
      cohort.memberships
        .filter((membership) => is(membership.status, 'ACTIVE'))
        .map((membership) => membership.menteeId),
    ),
  ]
}

function activeMentees(report: MentorCohortReport) {
  return report.mentees.filter((mentee) => is(mentee.membership.status, 'ACTIVE'))
}

type ReportMentee = MentorCohortReport['mentees'][number]

function menteeAverage(mentee: ReportMentee): number | null {
  return averageOf(mentee.modules.map((module) => toPercent(module.progressPercentage)))
}

function menteeStatus(mentee: ReportMentee) {
  return overallStatus(mentee.modules.map((module) => toProgressStatus(module.status)))
}

// Submitted quiz and exam attempts, newest first.
function submittedAttempts(mentee: ReportMentee) {
  return mentee.modules
    .flatMap((module) => module.assessments)
    .filter(
      (attempt) =>
        (is(attempt.status, 'PASSED') || is(attempt.status, 'FAILED')) &&
        timeOf(attempt.submittedAt) !== null,
    )
    .sort((a, b) => timeOf(b.submittedAt)! - timeOf(a.submittedAt)!)
}

function scoreText(score: unknown): string {
  return score === null || score === undefined || score === '' ? '' : ` with ${Number(score)}%`
}

function toCohort({ cohort, report }: CohortSource): MentorDashboardCohort {
  const mentees = report && activeMentees(report)
  const count = (status: ReturnType<typeof menteeStatus>) =>
    mentees && mentees.filter((mentee) => menteeStatus(mentee) === status).length
  const status = cohort.status.trim().toLowerCase()

  return {
    id: cohort.id,
    name: cohort.name,
    status: status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown',
    facility: cohort.facility?.name ?? null,
    menteesCount: activeMenteeIds(cohort)?.length ?? null,
    completedCount: count('Completed'),
    inProgressCount: count('In progress'),
    notStartedCount: count('Not started'),
    progress: mentees && averageOf(mentees.map(menteeAverage)),
    progressAvailable: Boolean(report),
  }
}

function toSessions({ cohort, sessions }: CohortSource, now: number): MentorDashboardSession[] {
  if (!sessions || !isOpen(cohort)) return []

  return sessions
    .filter((session) => {
      if (session.status === 'IN_PROGRESS') return true
      // A planned session stays listed until its end time has passed.
      const end = timeOf(`${session.endDate}T${session.endTime}`)
      return session.status === 'PLANNED' && end !== null && end >= now
    })
    .map((session) => {
      const start = `${session.startDate}T${session.startTime}`
      const startTime = timeOf(start)
      return {
        id: session.id,
        title: session.title,
        cohortId: cohort.id,
        cohort: cohort.name,
        start,
        sessionType: SESSION_TYPES[session.trainingType],
        location: session.venue,
        inProgress: session.status === 'IN_PROGRESS' || (startTime !== null && startTime <= now),
      }
    })
}

function toAttention({ cohort, report }: CohortSource, now: number): MentorDashboardAttention[] {
  if (!report || !is(cohort.status, 'ACTIVE')) return []

  // Waiting starts once the mentee has joined and has a module to start.
  const assignedAt = new Map(
    report.assignedModules.map((item) => [item.assignmentId, timeOf(item.assignedAt)]),
  )

  return activeMentees(report).flatMap((mentee): MentorDashboardAttention[] => {
    const base = { menteeId: mentee.id, menteeName: mentee.fullName, cohortName: cohort.name }

    const latest = submittedAttempts(mentee)[0]
    if (latest && is(latest.status, 'FAILED')) {
      return [
        {
          ...base,
          kind: 'failed',
          reason: `Failed ${latest.title || 'the latest assessment'}${scoreText(latest.score)}`,
          since: timeOf(latest.submittedAt)!,
        },
      ]
    }

    if (menteeStatus(mentee) !== 'Not started') return []
    const joined = timeOf(mentee.membership.assignedAt)
    const firstModule = mentee.modules
      .map((module) => assignedAt.get(module.assignmentId) ?? null)
      .filter((time): time is number => time !== null)
      .sort((a, b) => a - b)[0]
    if (joined === null || firstModule === undefined) return []

    const since = Math.max(joined, firstModule)
    const days = Math.floor((now - since) / DAY_MS)
    if (days < NOT_STARTED_DAYS) return []
    return [
      { ...base, kind: 'not-started', reason: `No module started after ${days} days`, since },
    ]
  })
}

function toActivity({ report }: CohortSource): MentorDashboardActivity[] {
  if (!report) return []

  return activeMentees(report).flatMap((mentee) => {
    const base = { menteeId: mentee.id, menteeName: mentee.fullName }
    const attempts = submittedAttempts(mentee).map((attempt) => {
      const passed = is(attempt.status, 'PASSED')
      return {
        ...base,
        id: attempt.id,
        kind: passed ? ('passed' as const) : ('failed' as const),
        text: `${passed ? 'passed' : 'did not pass'} ${attempt.title || 'an assessment'}${scoreText(attempt.score)}`,
        date: attempt.submittedAt!,
      }
    })
    const completions = mentee.modules
      .filter((module) => is(module.status, 'COMPLETED') && timeOf(module.completedAt) !== null)
      .map((module) => ({
        ...base,
        id: `completed-${module.progressId}`,
        kind: 'completed' as const,
        text: `completed ${module.module?.title || 'a module'}`,
        date: module.completedAt!,
      }))
    return [...attempts, ...completions]
  })
}

export function buildMentorDashboard(sources: CohortSource[], now = Date.now()): MentorDashboardData {
  const cohorts = sources.map(toCohort)
  const progressAvailable = sources.every((source) => source.report)
  const sessionsAvailable = sources.every((source) => source.sessions)
  const memberIds = sources.map(({ cohort }) => activeMenteeIds(cohort))

  const averages = sources.flatMap(({ report }) =>
    report ? activeMentees(report).map(menteeAverage) : [],
  )

  const warnings = [
    ...sources
      .filter((source) => !source.report)
      .map(({ cohort }) => `Learning progress could not be loaded for cohort "${cohort.name}".`),
    ...sources
      .filter((source) => source.report && !source.sessions)
      .map(({ cohort }) => `Some training sessions could not be loaded for cohort "${cohort.name}".`),
  ]

  return {
    activeCohorts: sources.filter(({ cohort }) => is(cohort.status, 'ACTIVE')).length,
    menteesCount: memberIds.includes(null) ? null : new Set(memberIds.flat()).size,
    averageProgress: progressAvailable ? averageOf(averages) : null,
    // Active cohorts first; the rest keep the backend's order.
    cohorts: [
      ...cohorts.filter((cohort) => cohort.status === 'Active'),
      ...cohorts.filter((cohort) => cohort.status !== 'Active'),
    ],
    sessions: sources
      .flatMap((source) => toSessions(source, now))
      .sort(
        (a, b) =>
          Number(b.inProgress) - Number(a.inProgress) ||
          (timeOf(a.start) ?? 0) - (timeOf(b.start) ?? 0),
      ),
    // Failed attempts first, then those who have waited longest.
    attention: sources
      .flatMap((source) => toAttention(source, now))
      .sort((a, b) => a.kind.localeCompare(b.kind) || a.since - b.since),
    activity: sources
      .flatMap(toActivity)
      .sort((a, b) => timeOf(b.date)! - timeOf(a.date)!),
    progressAvailable,
    sessionsAvailable,
    warnings,
  }
}

export async function getMentorDashboardData(assignmentId: string): Promise<MentorDashboardData> {
  const headers = { 'x-organization-assignment-id': assignmentId }
  const { data: cohorts } = await backendRequest<ApiCohort[]>('/emonc/cohorts/mine', { headers })

  if (!Array.isArray(cohorts)) {
    throw new Error('The cohorts response has an unexpected format.')
  }

  const sources = await Promise.all(
    cohorts.map(async (cohort): Promise<CohortSource> => {
      const report = await getMentorCohortReport(cohort.id, assignmentId).catch(() => null)
      // The report lists the assigned modules whose sessions are needed.
      if (!report) return { cohort, report, sessions: null }
      if (!isOpen(cohort)) return { cohort, report, sessions: [] }

      const sessions = await Promise.all(
        report.assignedModules.map(async (item) => {
          const path = `/emonc/training-sessions/assignments/${encodeURIComponent(item.assignmentId)}`
          return (await backendRequest<ApiTrainingSession[]>(path, { headers })).data
        }),
      ).then(
        (lists) => lists.flat(),
        () => null,
      )
      return { cohort, report, sessions }
    }),
  )

  return buildMentorDashboard(sources)
}
