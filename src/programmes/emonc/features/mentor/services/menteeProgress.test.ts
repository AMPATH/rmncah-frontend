import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../app/auth/services/authApi.ts', () => ({ backendRequest: vi.fn() }))

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { getMentorLearningPlans } from './mentor-learning-plan.service.ts'
import { getMentorMenteeDirectory } from './mentor-mentee-directory.service.ts'
import { averageOf, overallStatus, toPercent } from './progressSummary.ts'

const ana = { id: 'm1', firstName: 'Ana', lastName: 'One', email: 'ana@example.com' }
const ben = { id: 'm2', firstName: 'Ben', lastName: 'Two', email: 'ben@example.com' }

const cohort = {
  id: 'c1',
  name: 'Cohort A',
  description: null,
  startDate: null,
  endDate: null,
  status: 'ACTIVE',
  facility: { name: 'Facility A' },
  memberships: [
    { menteeId: 'm1', status: 'ACTIVE' },
    { menteeId: 'm2', status: 'REMOVED' },
  ],
}

const reportModule = (progressId: string, percent: number, status: string) => ({
  progressId,
  module: { title: `Module ${progressId}` },
  progressPercentage: percent,
  status,
  startedAt: null,
  completedAt: null,
  assessments: [
    { id: `${progressId}-try`, title: 'Quiz', type: 'SECTION_QUIZ', attemptNumber: 1, score: '75.00', passMark: '80.00', status: 'FAILED', submittedAt: null },
  ],
})

// Answers each backend path; an Error is thrown instead of returned.
function respond(answers: Record<string, unknown>) {
  vi.mocked(backendRequest).mockImplementation(async (path: string) => {
    const data = answers[path]
    if (data instanceof Error) throw data
    if (data === undefined) throw new Error(`Unexpected request: ${path}`)
    return { data } as never
  })
}

afterEach(() => vi.clearAllMocks())

describe('progress calculations', () => {
  it('keeps missing values apart from zero', () => {
    expect(toPercent(null)).toBeNull()
    expect(toPercent(0)).toBe(0)
    expect(averageOf([])).toBeNull()
    expect(averageOf([0, null, 50])).toBe(25)
  })

  it('is completed only when every module is', () => {
    expect(overallStatus([])).toBeNull()
    expect(overallStatus(['Completed', 'Completed'])).toBe('Completed')
    expect(overallStatus(['Completed', 'Not started'])).toBe('In progress')
    expect(overallStatus(['Not started', 'Not started'])).toBe('Not started')
  })
})

describe('getMentorMenteeDirectory', () => {
  it('joins mentees with their module progress and attempts', async () => {
    respond({
      '/emonc/cohorts/mine': [cohort],
      '/emonc/cohorts/c1/mentees': [{ menteeId: 'm1', mentee: ana }],
      '/emonc/reports/mentor/cohorts/c1': {
        mentees: [{ id: 'm1', modules: [reportModule('p1', 100, 'COMPLETED'), reportModule('p2', 50, 'IN_PROGRESS')] }],
      },
    })
    const { mentees, warnings } = await getMentorMenteeDirectory('a1')
    expect(warnings).toEqual([])
    expect(mentees).toHaveLength(1)
    expect(mentees[0]).toMatchObject({ name: 'Ana One', averageProgress: 75, completedModules: 1, status: 'In progress' })
    expect(mentees[0].modules[1].attempts[0]).toMatchObject({ score: 75, passMark: 80, status: 'FAILED' })
  })

  it('counts a mentee who left and rejoined once', async () => {
    const entry = { id: 'm1', modules: [reportModule('p1', 40, 'IN_PROGRESS')] }
    respond({
      '/emonc/cohorts/mine': [cohort],
      '/emonc/cohorts/c1/mentees': [{ menteeId: 'm1', mentee: ana }],
      '/emonc/reports/mentor/cohorts/c1': { mentees: [entry, entry] },
    })
    const { mentees } = await getMentorMenteeDirectory('a1')
    expect(mentees[0].modules).toHaveLength(1)
  })

  it('still lists mentees when progress cannot be loaded', async () => {
    respond({
      '/emonc/cohorts/mine': [cohort],
      '/emonc/cohorts/c1/mentees': [{ menteeId: 'm1', mentee: ana }],
      '/emonc/reports/mentor/cohorts/c1': new Error('offline'),
    })
    const { mentees, warnings } = await getMentorMenteeDirectory('a1')
    expect(mentees[0]).toMatchObject({ progressAvailable: false, averageProgress: null, status: null })
    expect(warnings).toHaveLength(1)
  })
})

describe('getMentorLearningPlans', () => {
  const base = {
    '/emonc/cohorts/mine': [cohort],
    '/emonc/cohort-module-assignments/c1/modules': [
      { id: 'as1', cohortId: 'c1', trainingModule: { id: 't1', title: 'Module 1', sections: [] } },
    ],
    '/emonc/training-sessions/assignments/as1': [],
  }

  it('leaves removed mentees out of the averages', async () => {
    const record = (mentee: typeof ana, percent: number, status: string) => ({
      id: `p-${mentee.id}`, menteeId: mentee.id, assignmentId: 'as1', progressPercentage: percent, status, mentee, assignment: { cohort: { id: 'c1' } },
    })
    respond({ ...base, '/emonc/progress/mentor': [record(ana, 80, 'IN_PROGRESS'), record(ben, 0, 'NOT_STARTED')] })
    const [plan] = (await getMentorLearningPlans('a1')).plans
    expect(plan.averageMenteeProgress).toBe(80)
    expect(plan.mentees?.map((mentee) => mentee.name)).toEqual(['Ana One'])
    expect(plan.modules[0].progress).toEqual({ averageProgress: 80, completedMentees: 0, trackedMentees: 1 })
  })

  it('marks progress as unavailable when it cannot be loaded', async () => {
    respond({ ...base, '/emonc/progress/mentor': new Error('offline') })
    const { plans, warnings } = await getMentorLearningPlans('a1')
    expect(plans[0].mentees).toBeNull()
    expect(plans[0].averageMenteeProgress).toBeNull()
    expect(plans[0].modules[0].progress).toBeNull()
    expect(warnings).toHaveLength(1)
  })
})
