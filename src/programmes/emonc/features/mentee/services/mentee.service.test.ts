import { beforeEach, describe, expect, it, vi } from 'vitest'

const backendRequest = vi.fn()

vi.mock('../../../../../app/auth/services/authApi.ts', () => ({
  backendRequest: (...args: unknown[]) => backendRequest(...args),
  AuthError: class extends Error {},
  endSessionHere: vi.fn(),
  refreshAccessToken: vi.fn(),
}))

import {
  formatDuration,
  getMenteeModules,
  getMenteeOverview,
  getMenteeResources,
  getMenteeTraining,
  markMaterialDone,
  sendFeedback,
  startQuiz,
  submitQuiz,
  toFeedback,
  toOverview,
  type ApiDashboard,
  type ApiSectionMaterial,
} from './mentee.service.ts'

// Made-up backend replies for one test mentee.

const learning = {
  cohort: { id: 'cohort-1', name: 'Test Cohort A', status: 'ACTIVE' },
  modules: [
    {
      assignmentId: 'assignment-1',
      id: 'module-1',
      title: 'Postpartum haemorrhage',
      description: null,
      learningObjectives: 'Recognise PPH early.',
      estimatedDurationMinutes: 90,
      status: 'IN_PROGRESS',
      progressPercentage: '50.00',
      totalSections: 2,
      completedSections: 1,
      sections: [
        { id: 'section-2', title: 'Management', description: null, displayOrder: 2, status: 'NOT STARTED', isUnlocked: false },
        { id: 'section-1', title: 'Recognition', description: null, displayOrder: 1, status: 'COMPLETED', isUnlocked: true },
      ],
    },
    {
      assignmentId: 'assignment-2',
      id: 'module-2',
      title: 'Pre-eclampsia',
      description: null,
      learningObjectives: null,
      estimatedDurationMinutes: null,
      status: 'NOT_STARTED',
      progressPercentage: 0,
      totalSections: 1,
      completedSections: 0,
      sections: [{ id: 'section-3', title: 'Screening', description: null, displayOrder: 1, status: 'NOT STARTED', isUnlocked: true }],
    },
  ],
}

const material = (id: string, displayOrder: number, extra: Partial<ApiSectionMaterial> = {}): ApiSectionMaterial => ({
  id,
  title: `Material ${id}`,
  description: null,
  type: 'VIDEO',
  fileUrl: '/uploads/learning-materials/file.mp4',
  fileName: 'file.mp4',
  externalUrl: null,
  durationSeconds: 5400,
  isRequired: true,
  displayOrder,
  progress: { status: 'NOT STARTED', watchedPercentage: 0 },
  ...extra,
})

const dashboard: ApiDashboard = {
  profile: {
    fullName: 'Test Mentee',
    email: 'test.mentee@example.org',
    phoneNumber: '',
    facilityId: 'facility-1',
    facilityName: 'Test Facility One',
    joinedAt: '2026-10-01T08:00:00Z',
  },
  cohort: { id: 'cohort-1', name: 'Test Cohort A', status: 'ACTIVE', startDate: '2026-11-01', endDate: null, facilityName: 'Test Facility One' },
  mentor: { fullName: 'Test Mentor', email: 'test.mentor@example.org', phoneNumber: null },
  learningSummary: { totalModules: 1, completedModules: 0, inProgressModules: 1, totalSections: 2, completedSections: 1, overallProgress: '50.00' },
  modules: [
    {
      assignmentId: 'assignment-1',
      id: 'module-1',
      title: 'Postpartum haemorrhage',
      description: null,
      status: 'IN_PROGRESS',
      progressPercentage: '50.00',
      totalSections: 2,
      completedSections: 1,
    },
  ],
  upcomingSessions: [
    {
      id: 'session-1',
      moduleTitle: 'Postpartum haemorrhage',
      title: 'Skills drill',
      description: '',
      trainingType: 'COMBINED',
      startDate: '2026-12-21',
      startTime: '09:00:00',
      endDate: '2026-12-21',
      endTime: '13:00:00',
      venue: 'Skills lab',
      notes: null,
      status: 'IN_PROGRESS',
    },
  ],
  assessments: {
    pending: [
      {
        id: 'quiz-1',
        title: 'Recognition quiz',
        type: 'SECTION_QUIZ',
        trainingModuleId: 'module-1',
        moduleTitle: 'Postpartum haemorrhage',
        sectionTitle: 'Recognition',
        passMark: '80.00',
        isUnlocked: true,
        status: 'FAILED',
        attemptCount: 2,
        latestAttempt: { id: 'a-2', attemptNumber: 2, score: '70.00', status: 'FAILED', startedAt: '2026-12-10T08:00:00Z', submittedAt: '2026-12-10T08:30:00Z' },
        passedAttempt: null,
      },
      {
        id: 'quiz-3',
        title: 'Final exam',
        type: 'FINAL_EXAM',
        trainingModuleId: 'module-1',
        moduleTitle: 'Postpartum haemorrhage',
        sectionTitle: null,
        passMark: '75',
        isUnlocked: false,
        status: 'NOT_STARTED',
        attemptCount: 0,
        latestAttempt: null,
        passedAttempt: null,
      },
    ],
    completed: [
      {
        id: 'quiz-2',
        title: 'Shock index',
        type: 'SECTION_QUIZ',
        trainingModuleId: 'module-1',
        moduleTitle: 'Postpartum haemorrhage',
        sectionTitle: 'Recognition',
        passMark: '70',
        isUnlocked: true,
        status: 'COMPLETED',
        attemptCount: 1,
        latestAttempt: { id: 'a-3', attemptNumber: 1, score: '90', status: 'PASSED', startedAt: null, submittedAt: '2026-12-11T08:00:00Z' },
        passedAttempt: { id: 'a-3', score: '90', submittedAt: '2026-12-11T08:00:00Z' },
      },
    ],
    competency: { status: 'PENDING' },
  },
}

// Answers the learning routes; materials per section, or an error.
function backendWith(materials: Record<string, ApiSectionMaterial[] | Error>) {
  backendRequest.mockImplementation((path: string) => {
    if (path === '/emonc/mentees/me/learning') return Promise.resolve({ data: learning })
    if (path === '/emonc/mentees/me/dashboard') return Promise.resolve({ data: dashboard })
    if (path === '/emonc/progress/mentees') return Promise.resolve({ data: [{ id: 'progress-1', assignmentId: 'assignment-1' }] })
    const match = /^\/emonc\/mentees\/me\/learning\/sections\/([^/]+)\/materials$/.exec(path)
    const found = match ? materials[match[1]] : undefined
    if (found instanceof Error) return Promise.reject(found)
    if (found) return Promise.resolve({ data: { section: {}, materials: found } })
    return Promise.reject(new Error(`No reply for ${path}`))
  })
}

beforeEach(() => {
  backendRequest.mockReset()
})

describe('mapping backend replies', () => {
  it('builds the overview from the dashboard', () => {
    const overview = toOverview(dashboard)
    expect(overview).toMatchObject({
      name: 'Test Mentee',
      phone: null,
      facilityName: 'Test Facility One',
      cohort: { id: 'cohort-1', name: 'Test Cohort A', startDate: '2026-11-01' },
      mentor: { name: 'Test Mentor', email: 'test.mentor@example.org', phone: null },
      competency: 'Final exam to pass',
      learning: { totalModules: 1, inProgressModules: 1, progress: 50 },
    })
    expect(overview.sessions[0]).toMatchObject({
      type: 'Theory and practical',
      startTime: '09:00',
      endTime: '13:00',
      description: null,
      happeningNow: true,
    })
  })

  it('lists every quiz, with its score and whether it is open', () => {
    const [failed, locked, passed] = toOverview(dashboard).assessments
    expect(failed).toMatchObject({
      status: 'Not passed',
      score: 70,
      passMark: 80,
      attemptCount: 2,
      assignmentId: 'assignment-1',
      sectionTitle: 'Recognition',
      locked: false,
    })
    expect(locked).toMatchObject({ status: 'Not started', kind: 'Final exam', locked: true, score: null })
    expect(locked.lockedReason).toMatch(/every section/)
    expect(passed).toMatchObject({ status: 'Passed', score: 90, locked: false })
  })

  it('names who replied to feedback', () => {
    expect(
      toFeedback({
        id: 'feedback-1',
        category: 'LEARNING_MATERIALS',
        subject: 'Video too long',
        description: 'Could it be split?',
        status: 'RESPONDED',
        cohort: { id: 'cohort-1', name: 'Test Cohort A' },
        trainingModule: { id: 'module-1', title: 'Postpartum haemorrhage' },
        reviewedBy: { firstName: 'Mary', lastName: 'Mentor' },
        reviewedAt: '2026-12-10T08:00:00Z',
        response: 'We will split it.',
        createdAt: '2026-12-09T08:00:00Z',
      }),
    ).toMatchObject({
      categoryLabel: 'Learning materials',
      status: 'Replied',
      moduleTitle: 'Postpartum haemorrhage',
      reply: 'We will split it.',
      repliedBy: 'Mary Mentor',
    })
  })

  it('writes durations people can read', () => {
    expect(formatDuration(null)).toBeNull()
    expect(formatDuration(30)).toBe('1 min')
    expect(formatDuration(600)).toBe('10 min')
    expect(formatDuration(7200)).toBe('2 h')
  })
})

describe('talking to the backend', () => {
  it('reads the overview from the dashboard route', async () => {
    backendWith({})
    expect((await getMenteeOverview()).name).toBe('Test Mentee')
    expect(backendRequest).toHaveBeenCalledWith('/emonc/mentees/me/dashboard', undefined)
  })

  it('loads modules in order with locked sections, objectives and materials', async () => {
    backendWith({
      'section-1': [material('m-2', 2, { progress: { status: 'IN_PROGRESS', watchedPercentage: '40.00' } }), material('m-1', 1, { progress: { status: 'COMPLETED', watchedPercentage: 100 } })],
      'section-3': new Error('Server unavailable'),
    })
    const [first, second] = await getMenteeModules()

    expect(first).toMatchObject({
      progressId: 'progress-1',
      cohortId: 'cohort-1',
      objectives: 'Recognise PPH early.',
      durationMinutes: 90,
      progress: 50,
      completedSections: 1,
      materialsLocked: false,
      materialsUnavailable: false,
    })
    expect(first.sections.map((section) => [section.title, section.locked])).toEqual([
      ['Recognition', false],
      ['Management', true],
    ])
    expect(first.materials.map((item) => [item.id, item.completed, item.watched])).toEqual([
      ['m-1', true, 100],
      ['m-2', false, 40],
    ])
    expect(first.materials[0].duration).toBe('1 h 30 min')
    expect(second).toMatchObject({ progressId: null, materialsUnavailable: true, materials: [] })
  })

  it('keeps materials locked when no section is open', async () => {
    const locked = {
      ...learning,
      modules: [{ ...learning.modules[1], sections: [{ ...learning.modules[1].sections[0], isUnlocked: false }] }],
    }
    backendRequest.mockImplementation((path: string) =>
      path === '/emonc/mentees/me/learning'
        ? Promise.resolve({ data: locked })
        : path === '/emonc/progress/mentees'
          ? Promise.resolve({ data: [] })
          : Promise.reject(new Error(`No reply for ${path}`)),
    )
    const [module] = await getMenteeModules()
    expect(module).toMatchObject({ materialsLocked: true, materialsUnavailable: false, materials: [] })
  })

  it('lists every section PDF and material of every module as resources', async () => {
    backendWith({ 'section-1': [material('m-1', 1)], 'section-3': [] })
    const resources = await getMenteeResources()
    expect(resources.map((item) => [item.id, item.type, item.section?.locked])).toEqual([
      ['section:section-1', 'Slides', false],
      ['section:section-2', 'Slides', true],
      ['m-1', 'Video', undefined],
      ['section:section-3', 'Slides', false],
    ])
    expect(resources[0]).toMatchObject({
      moduleTitle: 'Postpartum haemorrhage',
      fileName: 'Recognition.pdf',
      section: { id: 'section-1', progressId: 'progress-1' },
    })
    expect(resources[3].section?.progressId).toBeNull()
  })

  it('gives the current cohort and its modules for the forms', async () => {
    backendWith({})
    const training = await getMenteeTraining()
    expect(training.cohorts).toEqual([{ id: 'cohort-1', name: 'Test Cohort A', status: 'Active' }])
    expect(training.modules.map((module) => [module.id, module.cohortId])).toEqual([
      ['module-1', 'cohort-1'],
      ['module-2', 'cohort-1'],
    ])
  })

  it('marks a material done', async () => {
    backendRequest.mockResolvedValue({ data: {} })
    await markMaterialDone('progress-1', 'material-1')
    expect(backendRequest).toHaveBeenCalledWith('/emonc/progress/progress-1/materials/material-1', {
      method: 'PATCH',
      body: JSON.stringify({ isCompleted: true }),
    })
  })

  it('marks a video done with its full length', async () => {
    backendRequest.mockResolvedValue({ data: {} })
    await markMaterialDone('progress-1', 'video-1', 600)
    expect(backendRequest).toHaveBeenCalledWith('/emonc/progress/progress-1/materials/video-1', {
      method: 'PATCH',
      body: JSON.stringify({ isCompleted: true, lastPositionSeconds: 600 }),
    })
  })

  it('sends feedback about one module of one cohort', async () => {
    backendRequest.mockResolvedValue({
      data: {
        id: 'feedback-1',
        category: 'TRAINING',
        subject: 'Great drill',
        description: 'More practice please.',
        status: 'SUBMITTED',
        reviewedAt: null,
        response: null,
        createdAt: '2026-12-16T08:00:00Z',
      },
    })
    const feedback = {
      category: 'TRAINING' as const,
      subject: 'Great drill',
      description: 'More practice please.',
      cohortId: 'cohort-1',
      trainingModuleId: 'module-1',
    }

    const sent = await sendFeedback(feedback)

    expect(backendRequest).toHaveBeenCalledWith('/emonc/feedback', { method: 'POST', body: JSON.stringify(feedback) })
    expect(sent.status).toBe('Sent')
  })

  it('starts a quiz through the module it was assigned through', async () => {
    backendRequest.mockResolvedValue({
      data: {
        attempt: { id: 'attempt-3', attemptNumber: 3 },
        assessment: { title: 'Recognition quiz', passMark: '80.00' },
        questions: [
          { id: 'q-2', questionText: 'Second', type: 'MULTIPLE_CHOICE', options: ['A', 'B'], points: 1, displayOrder: 2 },
          { id: 'q-1', questionText: 'First', type: 'TRUE_FALSE', options: null, points: 1, displayOrder: 1 },
        ],
      },
    })
    const [quiz] = toOverview(dashboard).assessments

    const attempt = await startQuiz(quiz)

    expect(backendRequest).toHaveBeenCalledWith('/emonc/assessments/quiz-1/attempts?assignmentId=assignment-1', {
      method: 'POST',
    })
    expect(attempt.passMark).toBe(80)
    expect(attempt.questions.map((question) => [question.id, question.options])).toEqual([
      ['q-1', ['TRUE', 'FALSE']],
      ['q-2', ['A', 'B']],
    ])
  })

  it('sends one answer per question', async () => {
    backendRequest.mockResolvedValue({ data: { score: 100, passMark: 80, passed: true, message: 'Passed' } })
    const result = await submitQuiz('attempt-3', { 'q-1': 'TRUE', 'q-2': 'B' })
    expect(backendRequest).toHaveBeenCalledWith('/emonc/assessments/attempts/attempt-3/submit', {
      method: 'POST',
      body: JSON.stringify({
        answers: [
          { questionId: 'q-1', answer: 'TRUE' },
          { questionId: 'q-2', answer: 'B' },
        ],
      }),
    })
    expect(result).toEqual({ score: 100, passMark: 80, passed: true, message: 'Passed' })
  })
})
