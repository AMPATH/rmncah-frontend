import { beforeEach, describe, expect, it, vi } from 'vitest'

const backendRequest = vi.fn()
const fetchMock = vi.fn()

vi.mock('../../../../../app/auth/services/authApi.ts', () => ({
  backendRequest: (...args: unknown[]) => backendRequest(...args),
  AuthError: class extends Error {},
  endSessionHere: vi.fn(),
  refreshAccessToken: vi.fn(),
}))

vi.mock('../../../../../app/auth/services/authSession.ts', () => ({
  getAccessToken: () => 'token-1',
}))

import {
  cohortsOf,
  downloadMyReport,
  getCohortHistory,
  updateFeedback,
  type ApiMenteeReport,
} from './mentee.service.ts'
import {
  deleteNotification,
  formatWhen,
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  notificationKindOf,
} from '../../notifications/services/notifications.service.ts'
import {
  getSupportRequests,
  getSupportTasks,
  sendSupportRequest,
  submitSupportTask,
  toSupportTask,
  updateSupportRequest,
} from './support.service.ts'

beforeEach(() => {
  backendRequest.mockReset()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

// One test mentee's support request, as the backend sends it.
const challenge = {
  id: 'request-1',
  facilityId: 'facility-1',
  cohortId: 'cohort-1',
  trainingModuleId: null,
  category: 'EQUIPMENT',
  title: 'No oxytocin',
  description: 'None for a week.',
  priority: 'HIGH',
  status: 'IN_PROGRESS',
  reviewedAt: '2026-12-14T08:00:00Z',
  reviewNotes: 'Stock ordered.',
  resolutionSummary: null,
  resolvedAt: null,
  createdAt: '2026-12-12T08:00:00Z',
  facility: { id: 'facility-1', name: 'Test Facility One' },
  cohort: { id: 'cohort-1', name: 'Test Cohort A' },
  trainingModule: null,
}

describe('support requests', () => {
  it('lists the mentee’s own requests in plain words', async () => {
    backendRequest.mockResolvedValue({ data: [challenge, { ...challenge, id: 'request-2', status: 'REPORTED' }] })
    const [first, second] = await getSupportRequests()

    expect(backendRequest).toHaveBeenCalledWith('/emonc/challenges/mine', undefined)
    expect(first).toMatchObject({
      title: 'No oxytocin',
      categoryLabel: 'Equipment',
      status: 'In progress',
      stage: 'open',
      editable: false,
      facilityName: 'Test Facility One',
      cohortName: 'Test Cohort A',
      reviewNotes: 'Stock ordered.',
    })
    expect(second).toMatchObject({ status: 'Waiting', stage: 'waiting', editable: true })
  })

  it('sends a new request and changes one', async () => {
    backendRequest.mockResolvedValue({ data: { ...challenge, status: 'REPORTED' } })
    const request = {
      facilityId: 'facility-1',
      cohortId: 'cohort-1',
      category: 'EQUIPMENT' as const,
      priority: 'HIGH' as const,
      title: 'No oxytocin',
      description: 'None for a week.',
    }

    await sendSupportRequest(request)
    expect(backendRequest).toHaveBeenLastCalledWith('/emonc/challenges', { method: 'POST', body: JSON.stringify(request) })

    await updateSupportRequest('request-1', request)
    expect(backendRequest).toHaveBeenLastCalledWith('/emonc/challenges/request-1', {
      method: 'PATCH',
      body: JSON.stringify(request),
    })
  })
})

describe('support tasks', () => {
  const task = {
    id: 'task-1',
    challengeId: 'request-1',
    title: 'Try the ward computer',
    description: 'Open the slides there.',
    expectedOutcome: null,
    dueDate: '2026-12-10',
    status: 'PENDING' as const,
    completionNotes: null,
    reviewNotes: null,
    submittedAt: null,
    challenge: { id: 'request-1', title: 'Cannot open the slides' },
    createdBy: { firstName: 'Test', lastName: 'County Mentor' },
  }

  it('says which tasks are due, overdue or finished', () => {
    const today = new Date('2026-12-16T10:00:00')
    expect(toSupportTask(task, today)).toMatchObject({
      requestTitle: 'Cannot open the slides',
      status: 'To do',
      canSubmit: true,
      overdue: true,
      givenBy: 'Test County Mentor',
    })
    expect(toSupportTask({ ...task, dueDate: '2026-12-20' }, today).overdue).toBe(false)
    expect(toSupportTask({ ...task, status: 'NEEDS_REVISION' }, today)).toMatchObject({ status: 'Needs changes', canSubmit: true })
    expect(toSupportTask({ ...task, status: 'COMPLETED' }, today)).toMatchObject({ status: 'Done', canSubmit: false, overdue: false })
  })

  it('lists the tasks and sends one for review', async () => {
    backendRequest.mockResolvedValueOnce({ data: [task] })
    expect(await getSupportTasks()).toHaveLength(1)
    expect(backendRequest).toHaveBeenLastCalledWith('/emonc/challenges/actions/assigned-to-me', undefined)

    backendRequest.mockResolvedValueOnce({ data: { ...task, status: 'SUBMITTED_FOR_REVIEW' } })
    expect((await submitSupportTask('task-1', 'Done it.')).status).toBe('Sent for review')
    expect(backendRequest).toHaveBeenLastCalledWith('/emonc/challenges/actions/task-1/submit', {
      method: 'POST',
      body: JSON.stringify({ completionNotes: 'Done it.' }),
    })
  })
})

describe('notifications', () => {
  it('groups mentor change notifications with cohort news', () => {
    expect(notificationKindOf('TRANSFER_REQUEST_SUBMITTED')).toBe('cohort')
    expect(notificationKindOf('TRANSFER_REQUEST_REVIEWED')).toBe('cohort')
    expect(notificationKindOf('MENTEE_TRANSFERRED')).toBe('cohort')
  })

  it('reads the list and the unread count', async () => {
    backendRequest.mockResolvedValueOnce({
      data: {
        data: [
          { id: 'n-1', type: 'FEEDBACK_REVIEWED', title: 'Reviewed', message: 'Has a reply.', isRead: false, createdAt: '2026-12-16T08:00:00Z', actionUrl: '/emonc/mentee/feedback' },
        ],
        pagination: { total: 1 },
      },
    })
    expect(await getNotifications(5)).toEqual([
      { id: 'n-1', kind: 'feedback', title: 'Reviewed', message: 'Has a reply.', read: false, createdAt: '2026-12-16T08:00:00Z', actionUrl: '/emonc/mentee/feedback' },
    ])
    expect(backendRequest).toHaveBeenLastCalledWith('/emonc/notifications?page=1&limit=5', undefined)

    backendRequest.mockResolvedValueOnce({ data: { unreadCount: 3 } })
    expect(await getUnreadCount()).toBe(3)
  })

  it('marks read, marks all read and deletes', async () => {
    backendRequest.mockResolvedValue({ data: undefined })
    await markNotificationRead('n-1')
    expect(backendRequest).toHaveBeenLastCalledWith('/emonc/notifications/n-1/read', { method: 'PATCH' })
    await markAllNotificationsRead()
    expect(backendRequest).toHaveBeenLastCalledWith('/emonc/notifications/read-all', { method: 'PATCH' })
    await deleteNotification('n-1')
    expect(backendRequest).toHaveBeenLastCalledWith('/emonc/notifications/n-1', { method: 'DELETE' })
  })

  it('says today and yesterday in words', () => {
    const now = new Date('2026-12-16T15:00:00')
    expect(formatWhen('2026-12-16T08:00:00', now)).toBe('Today')
    expect(formatWhen('2026-12-15T08:00:00', now)).toBe('Yesterday')
    expect(formatWhen('2026-12-10T08:00:00', now)).toBe('10 Dec')
  })
})

describe('the rest of the mentee dashboard', () => {
  it('lists every cohort, current ones first', () => {
    const report = {
      cohortMemberships: [
        { cohortId: 'cohort-0', cohortName: 'Test Cohort Pilot', status: 'COMPLETED' },
        { cohortId: 'cohort-1', cohortName: 'Test Cohort A', status: 'ACTIVE' },
      ],
    } as ApiMenteeReport
    expect(cohortsOf(report)).toEqual([
      { id: 'cohort-1', name: 'Test Cohort A', status: 'Active' },
      { id: 'cohort-0', name: 'Test Cohort Pilot', status: 'Completed' },
    ])
  })

  it('changes feedback that has not been reviewed', async () => {
    backendRequest.mockResolvedValue({
      data: {
        id: 'feedback-1',
        category: 'TRAINING',
        subject: 'More practice',
        description: 'Please.',
        status: 'SUBMITTED',
        cohortId: 'cohort-1',
        trainingModuleId: 'module-1',
        reviewedAt: null,
        response: null,
        createdAt: '2026-12-16T08:00:00Z',
      },
    })
    const changes = {
      category: 'TRAINING' as const,
      subject: 'More practice',
      description: 'Please.',
      cohortId: 'cohort-1',
      trainingModuleId: 'module-1',
    }
    const updated = await updateFeedback('feedback-1', changes)
    expect(backendRequest).toHaveBeenCalledWith('/emonc/feedback/feedback-1', { method: 'PATCH', body: JSON.stringify(changes) })
    expect(updated).toMatchObject({ status: 'Sent', cohortId: 'cohort-1', moduleId: 'module-1' })
  })

  it('downloads the report as a PDF', async () => {
    const pdf = new Blob(['pdf'])
    fetchMock.mockResolvedValue({ ok: true, status: 200, blob: () => Promise.resolve(pdf) })
    expect(await downloadMyReport()).toBe(pdf)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/\/emonc\/reports\/mentee\/me\/pdf$/)
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer token-1')
    expect((init.headers as Headers).get('x-organization-assignment-id')).toBeNull()

    await downloadMyReport('assignment-place-1')
    expect((fetchMock.mock.calls[1][1].headers as Headers).get('x-organization-assignment-id')).toBe('assignment-place-1')
  })

  it('sends the mentee’s place with the report', async () => {
    backendRequest.mockResolvedValue({ data: { cohortMemberships: [] } })
    await getCohortHistory('assignment-place-1')
    expect(backendRequest).toHaveBeenCalledWith('/emonc/reports/mentee/me?limit=100', {
      headers: { 'x-organization-assignment-id': 'assignment-place-1' },
    })
  })
})

describe('the report', () => {
  it('lists modules, every attempt newest first, and the cohort history', async () => {
    const { getMyReport } = await import('./report.service.ts')
    backendRequest.mockResolvedValue({
      data: {
        generatedAt: '2026-12-17T08:00:00Z',
        mentee: { fullName: 'Test Mentee', email: 'test.mentee@example.org' },
        cohortMemberships: [{ cohortId: 'cohort-1', cohortName: 'Test Cohort A', status: 'ACTIVE', assignedAt: '2026-11-01T08:00:00Z', completedAt: null }],
        summary: {
          totalModules: 1,
          completedModules: 0,
          inProgressModules: 1,
          notStartedModules: 0,
          averageProgressPercentage: '45.50',
          totalAssessmentAttempts: 2,
          passedAttempts: 1,
          failedAttempts: 1,
        },
        modules: [
          {
            progressId: 'progress-1',
            cohort: { id: 'cohort-1', name: 'Test Cohort A' },
            module: { id: 'module-1', title: 'Postpartum haemorrhage' },
            progressPercentage: '45.50',
            status: 'IN_PROGRESS',
            completedAt: null,
            sections: [{ id: 's-1', status: 'COMPLETED' }, { id: 's-2', status: 'NOT STARTED' }],
            learningMaterials: [{ id: 'm-1', status: 'COMPLETED' }],
            assessments: [
              { id: 'a-1', title: 'Quiz', type: 'SECTION_QUIZ', attemptNumber: 1, score: '60', passMark: '80', status: 'FAILED', startedAt: null, submittedAt: '2026-12-09T08:00:00Z' },
              { id: 'a-2', title: 'Quiz', type: 'SECTION_QUIZ', attemptNumber: 2, score: '0', passMark: '80', status: 'IN_PROGRESS', startedAt: '2026-12-12T08:00:00Z', submittedAt: null },
            ],
          },
        ],
      },
    })

    const report = await getMyReport('assignment-place-1')

    expect(backendRequest).toHaveBeenCalledWith('/emonc/reports/mentee/me?limit=100', {
      headers: { 'x-organization-assignment-id': 'assignment-place-1' },
    })
    expect(report.summary.progress).toBe(46)
    expect(report.modules[0]).toMatchObject({ sectionsDone: 1, sectionsTotal: 2, materialsDone: 1, materialsTotal: 1, progress: 46 })
    expect(report.attempts.map((attempt) => [attempt.id, attempt.result, attempt.score])).toEqual([
      ['a-2', 'Unfinished', null],
      ['a-1', 'Not passed', 60],
    ])
    expect(report.cohorts).toEqual([
      { id: 'cohort-1', name: 'Test Cohort A', status: 'Active', joinedAt: '2026-11-01T08:00:00Z', finishedAt: null },
    ])
  })
})
