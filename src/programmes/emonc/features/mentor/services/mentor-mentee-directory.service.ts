import type {
  MentorAssignedMentee,
  MentorMenteeModule,
} from '../types/mentor.types.ts'

import { getCohortMentees, getMyCohorts } from './mentor-cohort.service.ts'
import { getMentorCohortReport } from './mentor-cohort-report.service.ts'
import type { MentorCohortReportMentee } from './mentor-cohort-report.service.ts'
import {
  averageOf,
  overallStatus,
  toPercent,
  toProgressStatus,
} from './progressSummary.ts'

export interface MentorMenteeDirectory {
  mentees: MentorAssignedMentee[]
  cohortNames: string[]
  warnings: string[]
}

function toScore(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function toModules(
  report: MentorCohortReportMentee,
  cohortName: string,
): MentorMenteeModule[] {
  return report.modules.map((item) => ({
    id: item.progressId,
    title: item.module?.title || 'Module unavailable',
    cohortName,
    progressPercentage: toPercent(item.progressPercentage),
    status: toProgressStatus(item.status),
    startedAt: item.startedAt,
    completedAt: item.completedAt,
    attempts: item.assessments.map((attempt) => ({
      id: attempt.id,
      assessmentId: attempt.assessmentId,
      title: attempt.title || 'Assessment',
      type: attempt.type,
      attemptNumber: attempt.attemptNumber,
      score: toScore(attempt.score),
      passMark: toScore(attempt.passMark),
      status: attempt.status,
      submittedAt: attempt.submittedAt,
    })),
  }))
}

// The mentor's active mentees with their learning progress. The mentee list is
// still returned when a cohort's progress cannot be loaded.
export async function getMentorMenteeDirectory(
  assignmentId: string,
): Promise<MentorMenteeDirectory> {
  const cohorts = await getMyCohorts(assignmentId)

  const [rosters, reports] = await Promise.all([
    Promise.all(cohorts.map((cohort) => getCohortMentees(cohort.id, assignmentId))),
    Promise.allSettled(
      cohorts.map((cohort) => getMentorCohortReport(cohort.id, assignmentId)),
    ),
  ])

  const warnings: string[] = []
  const byId = new Map<string, MentorAssignedMentee>()

  cohorts.forEach((cohort, index) => {
    const roster = rosters[index]
    if (!Array.isArray(roster)) {
      throw new Error(
        `The mentee response for cohort "${cohort.name}" has an unexpected format.`,
      )
    }

    const result = reports[index]
    const report = result.status === 'fulfilled' ? result.value : null
    if (!report && roster.length > 0) {
      warnings.push(`Learning progress could not be loaded for cohort "${cohort.name}".`)
    }

    for (const { mentee } of roster) {
      if (!mentee?.id) {
        throw new Error(
          `The mentee response for cohort "${cohort.name}" contains incomplete identity data.`,
        )
      }

      const entry: MentorAssignedMentee = byId.get(mentee.id) ?? {
        id: mentee.id,
        name:
          [mentee.firstName, mentee.lastName].filter(Boolean).join(' ').trim() ||
          'Name unavailable',
        email: mentee.email ?? '',
        cohortNames: [],
        facilityNames: [],
        progressAvailable: true,
        averageProgress: null,
        completedModules: 0,
        status: null,
        modules: [],
      }
      byId.set(mentee.id, entry)

      if (!entry.cohortNames.includes(cohort.name)) entry.cohortNames.push(cohort.name)
      if (cohort.facility && !entry.facilityNames.includes(cohort.facility)) {
        entry.facilityNames.push(cohort.facility)
      }

      // A mentee who left and rejoined is listed twice with the same modules.
      const own = report?.mentees.find((item) => item.id === mentee.id)
      if (own) entry.modules.push(...toModules(own, cohort.name))
      else entry.progressAvailable = false
    }
  })

  const mentees = Array.from(byId.values(), (mentee) => {
    if (!mentee.progressAvailable) return mentee
    const statuses = mentee.modules.map((module) => module.status)
    return {
      ...mentee,
      averageProgress: averageOf(mentee.modules.map((module) => module.progressPercentage)),
      completedModules: statuses.filter((status) => status === 'Completed').length,
      status: overallStatus(statuses),
    }
  })

  return {
    mentees: mentees.sort((a, b) => a.name.localeCompare(b.name)),
    cohortNames: cohorts.map((cohort) => cohort.name),
    warnings,
  }
}
