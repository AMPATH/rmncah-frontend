// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

const place = vi.hoisted(() => ({ permissions: [] as string[] }))

vi.mock('../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))
vi.mock('../../../../../app/auth/hooks/useAuth', () => {
  const user = {
    id: 'mentor-1',
    places: [
      {
        organizationAssignmentId: 'place-1', level: 'FACILITY', place: { id: 'f1', name: 'Test Facility' },
        roles: [{ code: 'MENTOR', module: 'EMONC' }],
        get permissions() { return place.permissions },
      },
    ],
  }
  return { useAuth: () => ({ state: { status: 'signedIn', user } }) }
})

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import AssessmentsPage from './AssessmentsPage'
import CohortSubmissionsPage from './CohortSubmissionsPage'
import ResourcesPage from './ResourcesPage'

const request = vi.mocked(backendRequest)

// Carbon's tabs use these, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
Element.prototype.scrollIntoView = () => {}

const attempt = (id: string, assessmentId: string, attemptNumber: number, status: string, score: string) => ({
  id, assessmentId, title: `Quiz ${assessmentId}`, type: 'SECTION_QUIZ', attemptNumber, status, score, passMark: '80.00',
  startedAt: null, submittedAt: status === 'IN_PROGRESS' ? null : '2026-11-02T08:00:00Z',
})
const summary = {
  totalCohorts: 1, activeCohorts: 1, completedCohorts: 0, totalMentees: 2, activeMentees: 1, pausedMentees: 0, removedMentees: 1,
  transferredMentees: 0, totalModules: 1, totalProgressRecords: 2, completedModules: 0, inProgressModules: 1, notStartedModules: 0,
  totalAssessmentAttempts: 4, passedAttempts: 1, failedAttempts: 2,
  // What the backend really sends: 100 times too high.
  averageProgressPercentage: 6000,
}
const reportMentee = (id: string, name: string, status: string, progressPercentage: string, assessments: unknown[]) => ({
  id, fullName: name, email: `${id}@example.com`, membership: { id: `ms-${id}`, status }, summary,
  modules: [
    { progressId: `p-${id}`, assignmentId: 'as1', module: { id: 't1', title: 'Cord prolapse' }, progressPercentage, status: 'IN_PROGRESS', startedAt: null, completedAt: null, assessments },
  ],
})
const cohort = { id: 'c1', name: 'Day team', status: 'ACTIVE', description: null, startDate: '2026-10-01', endDate: '2027-01-31' }
const section = (id: string, title: string, fileName: string | null) => ({ id, title, fileName, fileSize: 1000, displayOrder: 1 })

let answers: Record<string, unknown>

beforeEach(() => {
  place.permissions = []
  answers = {
    '/emonc/cohorts/mine': [{ ...cohort, facility: null, memberships: [{ menteeId: 'm1', status: 'ACTIVE' }] }],
    '/emonc/cohorts/c1/mentees': [{ menteeId: 'm1', mentee: { id: 'm1', firstName: 'Ana', lastName: 'One', email: 'm1@example.com' } }],
    '/emonc/progress/mentor': [{ menteeId: 'm1', progressPercentage: '60.00', assignment: { cohort: { id: 'c1' } } }],
    '/emonc/reports/mentor/cohorts': { generatedAt: '2026-12-01T08:00:00Z', summary, cohorts: [{ cohort, facility: null, summary }] },
    '/emonc/reports/mentor/cohorts/c1': {
      generatedAt: '2026-12-01T08:00:00Z', cohort, facility: null, summary,
      assignedModules: [{ assignmentId: 'as1', assignedAt: '2026-10-02', module: { id: 't1', title: 'Cord prolapse' } }],
      mentees: [
        reportMentee('m1', 'Ana One', 'ACTIVE', '60.00', [
          attempt('t1', 'A', 1, 'FAILED', '50.00'),
          attempt('t2', 'A', 2, 'PASSED', '90.00'),
          attempt('t3', 'B', 1, 'FAILED', '40.00'),
          attempt('t4', 'C', 1, 'IN_PROGRESS', '0.00'),
        ]),
        reportMentee('m2', 'Ben Two', 'REMOVED', '100.00', []),
      ],
    },
    '/emonc/cohort-module-assignments/c1/modules': [
      { id: 'as1', trainingModule: { id: 't1', title: 'Cord prolapse', sections: [section('s1', 'First actions', 'one.pdf'), section('s2', 'No file yet', null)] } },
    ],
    '/emonc/learning-materials/module/t1': {
      data: [
        { id: 'l1', title: 'Drill video', type: 'VIDEO', isActive: true, externalUrl: 'https://example.com/v' },
        { id: 'l2', title: 'Unsafe video', type: 'VIDEO', isActive: true, externalUrl: 'javascript:alert(1)' },
      ],
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    },
  }
  request.mockImplementation(((path: string) => Promise.resolve({ data: answers[path.split('?')[0]] ?? [] })) as typeof backendRequest)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const open = (page: React.ReactNode) => render(<MemoryRouter>{page}</MemoryRouter>)
const rows = (table: string) => within(screen.getByRole('table', { name: table })).getAllByRole('row').slice(1).map((row) => row.textContent ?? '')

describe('AssessmentsPage', () => {
  it('shows the latest result of each assessment, those not passed first', async () => {
    open(<AssessmentsPage title="Assessments" />)
    await screen.findByRole('button', { name: 'Quiz A' })
    const shown = rows('Results')
    expect(shown.map((row) => row.match(/Quiz [ABC]/)?.[0])).toEqual(['Quiz B', 'Quiz C', 'Quiz A'])
    expect(shown[2]).toContain('90%')
    // The 0 of an unfinished attempt is not a score.
    expect(shown[1]).not.toMatch(/(^|\D)0%/)
  })

  it('opens every attempt', async () => {
    open(<AssessmentsPage title="Assessments" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Quiz A' }))
    expect(rows('Attempts')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Ana One' }).getAttribute('href')).toBe('/emonc/mentor/mentees?mentee=m1')
  })
})

describe('CohortSubmissionsPage', () => {
  it('works out averages itself and leaves out mentees who left', async () => {
    open(<CohortSubmissionsPage title="Cohort reports" />)
    const link = await screen.findByRole('button', { name: 'Day team' })
    expect(within(link.closest('tr')!).getByText('60%')).toBeTruthy()
    fireEvent.click(link)
    await screen.findByRole('link', { name: 'Ana One' })
    expect(rows('Mentees')).toHaveLength(1)
    expect(rows('Mentees')[0]).toContain('60%')
  })

  it('offers downloads only with the export permission', async () => {
    open(<CohortSubmissionsPage title="Cohort reports" />)
    await screen.findByRole('button', { name: 'Day team' })
    expect(screen.queryByRole('button', { name: /PDF/ })).toBeNull()
    cleanup()
    place.permissions = ['emonc.reports.export']
    open(<CohortSubmissionsPage title="Cohort reports" />)
    expect(await screen.findByRole('button', { name: /PDF/ })).toBeTruthy()
  })
})

describe('ResourcesPage', () => {
  it('lists section PDFs and opens only web links', async () => {
    open(<ResourcesPage title="Resources" />)
    expect(await screen.findByRole('button', { name: 'First actions' })).toBeTruthy()
    expect(screen.queryByText('No file yet')).toBeNull()
    expect(screen.getByRole('link', { name: 'Watch Drill video' }).getAttribute('href')).toBe('https://example.com/v')
    expect(screen.queryByRole('link', { name: 'Watch Unsafe video' })).toBeNull()
  })

  it('does not offer section PDFs without an active cohort', async () => {
    answers['/emonc/cohorts/mine'] = [{ ...cohort, status: 'COMPLETED', memberships: [] }]
    open(<ResourcesPage title="Resources" />)
    await waitFor(() => expect(screen.getByText('Needs an active cohort')).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'Download First actions' })).toBeNull()
  })
})
