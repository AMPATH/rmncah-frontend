import { requestData, cohortsOf, moduleStatusOf, type MenteeCohort, type ModuleStatus } from './mentee.service.ts'
import { clampPercent } from '../../../services/percent.ts'

// The mentee's full training record: GET /emonc/reports/mentee/me.

type ApiItemStatus = 'NOT STARTED' | 'IN_PROGRESS' | 'COMPLETED'

interface ApiReport {
  generatedAt?: string
  mentee: { fullName: string; email: string }
  cohortMemberships: {
    cohortId: string
    cohortName: string | null
    status: string
    assignedAt: string | null
    completedAt: string | null
  }[]
  summary: {
    totalModules: number
    completedModules: number
    inProgressModules: number
    notStartedModules: number
    averageProgressPercentage: number | string
    totalAssessmentAttempts: number
    passedAttempts: number
    failedAttempts: number
  }
  modules: {
    progressId: string
    cohort: { id: string; name: string } | null
    module: { id: string; title: string } | null
    progressPercentage: number | string
    status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED'
    completedAt: string | null
    sections: { id: string; status: ApiItemStatus }[]
    learningMaterials: { id: string; status: ApiItemStatus }[]
    assessments: {
      id: string
      title: string | null
      type: 'SECTION_QUIZ' | 'FINAL_EXAM' | null
      attemptNumber: number
      score: number | string
      passMark: number | string
      status: 'IN_PROGRESS' | 'PASSED' | 'FAILED'
      startedAt: string | null
      submittedAt: string | null
    }[]
  }[]
}

export interface ReportModule {
  id: string
  title: string
  cohortName: string
  progress: number
  status: ModuleStatus
  sectionsDone: number
  sectionsTotal: number
  materialsDone: number
  materialsTotal: number
  completedAt: string | null
}

export interface ReportAttempt {
  id: string
  quiz: string
  kind: 'Section quiz' | 'Final exam'
  moduleTitle: string
  attemptNumber: number
  score: number | null
  passMark: number
  result: 'Passed' | 'Not passed' | 'Unfinished'
  date: string | null
}

export interface ReportCohort extends MenteeCohort {
  joinedAt: string | null
  finishedAt: string | null
}

export interface MenteeReport {
  name: string
  generatedAt: string | null
  summary: {
    progress: number
    totalModules: number
    completedModules: number
    inProgressModules: number
    attempts: number
    passedAttempts: number
    failedAttempts: number
  }
  modules: ReportModule[]
  attempts: ReportAttempt[]
  cohorts: ReportCohort[]
}

const done = (items: { status: ApiItemStatus }[]) => items.filter((item) => item.status === 'COMPLETED').length

export function toReport(report: ApiReport): MenteeReport {
  const statuses = new Map(cohortsOf(report).map((cohort) => [cohort.id, cohort.status]))
  const modules = report.modules.filter((item) => item.module)

  return {
    name: report.mentee.fullName,
    generatedAt: report.generatedAt ?? null,
    summary: {
      progress: Math.round(clampPercent(report.summary.averageProgressPercentage)),
      totalModules: report.summary.totalModules,
      completedModules: report.summary.completedModules,
      inProgressModules: report.summary.inProgressModules,
      attempts: report.summary.totalAssessmentAttempts,
      passedAttempts: report.summary.passedAttempts,
      failedAttempts: report.summary.failedAttempts,
    },
    modules: modules.map((item) => ({
      id: item.module!.id,
      title: item.module!.title,
      cohortName: item.cohort?.name ?? '',
      progress: Math.round(clampPercent(item.progressPercentage)),
      status: moduleStatusOf(item.status),
      sectionsDone: done(item.sections),
      sectionsTotal: item.sections.length,
      materialsDone: done(item.learningMaterials),
      materialsTotal: item.learningMaterials.length,
      completedAt: item.completedAt,
    })),
    // Newest attempt first.
    attempts: modules
      .flatMap((item) =>
        item.assessments.map((attempt) => ({
          id: attempt.id,
          quiz: attempt.title ?? 'Untitled quiz',
          kind: attempt.type === 'FINAL_EXAM' ? ('Final exam' as const) : ('Section quiz' as const),
          moduleTitle: item.module!.title,
          attemptNumber: attempt.attemptNumber,
          score: attempt.status === 'IN_PROGRESS' ? null : Number(attempt.score),
          passMark: Number(attempt.passMark),
          result:
            attempt.status === 'PASSED'
              ? ('Passed' as const)
              : attempt.status === 'FAILED'
                ? ('Not passed' as const)
                : ('Unfinished' as const),
          date: attempt.submittedAt ?? attempt.startedAt,
        })),
      )
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
    cohorts: report.cohortMemberships.map((membership) => ({
      id: membership.cohortId,
      name: membership.cohortName ?? 'Unnamed cohort',
      status: statuses.get(membership.cohortId) ?? 'Removed',
      joinedAt: membership.assignedAt,
      finishedAt: membership.completedAt,
    })),
  }
}

// placeId: the organisation assignment of the mentee's EmONC place.
export async function getMyReport(placeId?: string | null): Promise<MenteeReport> {
  return toReport(
    await requestData<ApiReport>(
      '/emonc/reports/mentee/me?limit=100',
      placeId ? { headers: { 'x-organization-assignment-id': placeId } } : undefined,
    ),
  )
}
