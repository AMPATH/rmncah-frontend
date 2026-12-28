import type { MentorCohortReport, MentorCohortReportMentee, MentorCohortReportMenteeModule } from './mentor-cohort-report.service'
import { averageOf, toPercent } from './progressSummary.ts'

// The averages in the backend report are 100 times too high, so they are worked
// out here from the progress of each module, which is correct.

export function menteeProgress(mentee: MentorCohortReportMentee): number | null {
  return averageOf(mentee.modules.map((module) => toPercent(module.progressPercentage)))
}

// People still in the cohort, once each: someone who left and came back is in the report twice.
export function currentMentees(report: MentorCohortReport): MentorCohortReportMentee[] {
  const current = report.mentees.filter((mentee) => !['REMOVED', 'TRANSFERRED'].includes(mentee.membership.status))
  return [...new Map(current.map((mentee) => [mentee.id, mentee])).values()]
}

export function moduleRows(report: MentorCohortReport) {
  const records = currentMentees(report).flatMap((mentee) => mentee.modules)

  return report.assignedModules.map(({ assignmentId, assignedAt, module }) => {
    const own = records.filter((record: MentorCohortReportMenteeModule) => record.assignmentId === assignmentId)
    return {
      id: assignmentId,
      title: module.title,
      assignedAt,
      mentees: own.length,
      completed: own.filter((record) => record.status === 'COMPLETED').length,
      progress: averageOf(own.map((record) => toPercent(record.progressPercentage))),
    }
  })
}

export function attemptRows(report: MentorCohortReport) {
  return currentMentees(report).flatMap((mentee) =>
    mentee.modules.flatMap((record) =>
      record.assessments.map((attempt) => ({
        ...attempt,
        title: attempt.title || 'Assessment',
        menteeName: mentee.fullName,
        moduleTitle: record.module?.title ?? 'Module not available',
      })),
    ),
  )
}
