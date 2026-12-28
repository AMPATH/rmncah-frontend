import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../app/auth/services/authApi.ts', () => ({ backendRequest: vi.fn() }))

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { buildMentorDashboard, getMentorDashboardData } from './mentor-dashboard.service.ts'
import type { ApiCohort, ApiTrainingSession, CohortSource } from './mentor-dashboard.service.ts'
import type { MentorCohortReport } from './mentor-cohort-report.service.ts'

const NOW = new Date('2027-01-20T10:00:00').getTime()

type Attempt = [status: string, submittedAt: string | null]

const module = (id: string, percent: number, status: string, attempts: Attempt[] = [], completedAt: string | null = null) => ({
  progressId: id, assignmentId: 'as1', module: { title: `Module ${id}` }, progressPercentage: percent, status, startedAt: null, completedAt,
  assessments: attempts.map(([result, submittedAt], index) => ({ id: `${id}-${index}`, title: `Quiz ${index + 1}`, score: '70.00', status: result, submittedAt })),
})

const mentee = (id: string, modules: ReturnType<typeof module>[], status = 'ACTIVE', assignedAt = '2027-01-01T08:00:00') => ({
  id, fullName: `Mentee ${id}`, membership: { status, assignedAt }, modules,
})

const cohort = (status = 'ACTIVE', id = 'c1'): ApiCohort => ({
  id, name: `Cohort ${id}`, status, facility: { name: 'Facility A' }, memberships: [{ menteeId: `${id}-m1`, status: 'ACTIVE' }],
})

const source = (mentees: ReturnType<typeof mentee>[], extra: Partial<CohortSource> = {}, modulesAssignedAt = '2027-01-01T08:00:00'): CohortSource => ({
  cohort: cohort(),
  report: { mentees, assignedModules: [{ assignmentId: 'as1', assignedAt: modulesAssignedAt }] } as unknown as MentorCohortReport,
  sessions: [],
  ...extra,
})

const session = (id: string, status: ApiTrainingSession['status'], start: string, end: string): ApiTrainingSession => ({
  id, title: id, trainingType: 'THEORY', status, venue: null,
  startDate: start.slice(0, 10), startTime: start.slice(11), endDate: end.slice(0, 10), endTime: end.slice(11),
})

afterEach(() => vi.clearAllMocks())

describe('cohort figures', () => {
  it('counts active mentees by their status across all modules', () => {
    const [result] = buildMentorDashboard([
      source([
        mentee('1', [module('a', 100, 'COMPLETED'), module('b', 100, 'COMPLETED')]),
        mentee('2', [module('c', 100, 'COMPLETED'), module('d', 0, 'NOT_STARTED')]),
        mentee('3', [module('e', 0, 'NOT_STARTED')]),
        mentee('4', [module('f', 0, 'NOT_STARTED')], 'REMOVED'),
      ]),
    ], NOW).cohorts
    expect(result).toMatchObject({ completedCount: 1, inProgressCount: 1, notStartedCount: 1, progress: 50 })
  })

  it('lists active cohorts first', () => {
    const { cohorts, activeCohorts } = buildMentorDashboard(
      [source([], { cohort: cohort('COMPLETED', 'c1') }), source([], { cohort: cohort('ACTIVE', 'c2') })], NOW)
    expect(cohorts.map((item) => item.id)).toEqual(['c2', 'c1'])
    expect(activeCohorts).toBe(1)
  })

  it('shows no totals when a cohort could not be loaded', () => {
    const result = buildMentorDashboard([source([], { report: null, sessions: null })], NOW)
    expect(result).toMatchObject({ averageProgress: null, progressAvailable: false, sessionsAvailable: false })
    expect(result.warnings).toHaveLength(1)
  })
})

describe('sessions', () => {
  it('keeps running sessions, drops finished ones and sorts the rest', () => {
    const { sessions } = buildMentorDashboard([
      source([], {
        sessions: [
          session('later', 'PLANNED', '2027-01-25T09:00:00', '2027-01-25T10:00:00'),
          session('soon', 'PLANNED', '2027-01-21T09:00:00', '2027-01-21T10:00:00'),
          session('now', 'PLANNED', '2027-01-20T09:00:00', '2027-01-20T12:00:00'),
          session('past', 'PLANNED', '2027-01-19T09:00:00', '2027-01-19T10:00:00'),
          session('cancelled', 'CANCELLED', '2027-01-25T09:00:00', '2027-01-25T10:00:00'),
        ],
      }),
    ], NOW)
    expect(sessions.map((item) => [item.id, item.inProgress])).toEqual([['now', true], ['soon', false], ['later', false]])
  })
})

describe('mentees requiring attention', () => {
  const kinds = (sources: CohortSource[]) => buildMentorDashboard(sources, NOW).attention.map((item) => item.kind)

  it('flags a failed latest attempt, but not one passed since', () => {
    const failed: Attempt = ['FAILED', '2027-01-10T08:00:00']
    expect(kinds([source([mentee('1', [module('a', 40, 'IN_PROGRESS', [failed])])])])).toEqual(['failed'])
    expect(kinds([source([mentee('1', [module('a', 40, 'IN_PROGRESS', [failed, ['PASSED', '2027-01-11T08:00:00']])])])])).toEqual([])
  })

  it('flags a mentee who has not started after 14 days', () => {
    const idle = [module('a', 0, 'NOT_STARTED')]
    expect(kinds([source([mentee('1', idle)])])).toEqual(['not-started'])
    expect(kinds([source([mentee('1', idle, 'ACTIVE', '2027-01-10T08:00:00')])])).toEqual([])
    // Joined long ago, but only just given a module.
    expect(kinds([source([mentee('1', idle)], {}, '2027-01-19T08:00:00')])).toEqual([])
  })

  it('ignores mentees who left and cohorts that are not active', () => {
    const idle = [module('a', 0, 'NOT_STARTED')]
    expect(kinds([source([mentee('1', idle, 'REMOVED')])])).toEqual([])
    expect(kinds([source([mentee('1', idle)], { cohort: cohort('COMPLETED') })])).toEqual([])
  })
})

describe('recent activity', () => {
  it('mixes results and completed modules, newest first', () => {
    const { activity } = buildMentorDashboard([
      source([
        mentee('1', [module('a', 100, 'COMPLETED', [['FAILED', '2027-01-05T08:00:00'], ['PASSED', '2027-01-06T08:00:00'], ['IN_PROGRESS', null]], '2027-01-07T08:00:00')]),
      ]),
    ], NOW)
    expect(activity.map((item) => item.kind)).toEqual(['completed', 'passed', 'failed'])
    expect(activity[1].text).toBe('passed Quiz 2 with 70%')
  })
})

describe('getMentorDashboardData', () => {
  it('sends the assignment with every request and survives failed sessions', async () => {
    vi.mocked(backendRequest).mockImplementation(async (path: string) => {
      if (path === '/emonc/cohorts/mine') return { data: [cohort()] } as never
      if (path === '/emonc/reports/mentor/cohorts/c1') return { data: source([]).report } as never
      throw new Error('offline')
    })
    const result = await getMentorDashboardData('a1')
    expect(result.sessionsAvailable).toBe(false)
    expect(result.progressAvailable).toBe(true)
    expect(result.warnings).toHaveLength(1)
    for (const [, init] of vi.mocked(backendRequest).mock.calls) {
      expect(init?.headers).toEqual({ 'x-organization-assignment-id': 'a1' })
    }
  })
})
