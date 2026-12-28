// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

vi.mock('../../../../../app/auth/hooks/useAuth', () => ({
  useAuth: () => ({ state: { status: 'signedIn', user: { id: 'mentor-1' } } }),
}))
vi.mock('../services/mentor-cohort.service', () => ({ findMentorAssignmentId: () => 'a1' }))
vi.mock('../services/mentor-mentee-directory.service', () => ({ getMentorMenteeDirectory: vi.fn() }))
vi.mock('../services/mentor-learning-plan.service', () => ({ getMentorLearningPlans: vi.fn() }))

import { getMentorMenteeDirectory } from '../services/mentor-mentee-directory.service'
import { getMentorLearningPlans } from '../services/mentor-learning-plan.service'
import type { MentorAssignedMentee } from '../types/mentor.types'
import LearningPlanPage from './LearningPlanPage'
import MenteesPage from './MenteesPage'

const mentee = (id: string, name: string, percent: number | null): MentorAssignedMentee => ({
  id,
  name,
  email: `${id}@example.com`,
  cohortNames: ['Cohort A'],
  facilityNames: ['Facility A'],
  progressAvailable: true,
  averageProgress: percent,
  completedModules: 0,
  status: percent === null ? null : percent === 0 ? 'Not started' : 'In progress',
  modules:
    percent === null
      ? []
      : [
          {
            id: `p-${id}`,
            title: 'Cord prolapse',
            cohortName: 'Cohort A',
            progressPercentage: percent,
            status: percent === 0 ? 'Not started' : 'In progress',
            startedAt: null,
            completedAt: null,
            attempts: [
              { id: `t-${id}`, assessmentId: 'q1', title: 'Quiz 1', type: 'SECTION_QUIZ', attemptNumber: 1, score: 70, passMark: 80, status: 'FAILED', submittedAt: null },
            ],
          },
        ],
})

const directory = {
  mentees: [mentee('m1', 'Ana One', 60), mentee('m2', 'Ben Two', null), mentee('m3', 'Cy Three', 0)],
  cohortNames: ['Cohort A'],
  warnings: [],
}

const names = () =>
  within(screen.getByRole('table', { name: 'Assigned mentees' }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelector('strong')?.textContent)

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  Element.prototype.scrollIntoView = () => {}
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {},
  })) as unknown as typeof window.matchMedia
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MenteesPage', () => {
  const open = (address = '/emonc/mentor/mentees') =>
    render(<MemoryRouter initialEntries={[address]}><MenteesPage title="Mentees" /></MemoryRouter>)

  it('sorts by progress and keeps mentees without a figure last', async () => {
    vi.mocked(getMentorMenteeDirectory).mockResolvedValue(directory)
    open()
    await screen.findByText('Ana One')
    const header = screen.getByRole('button', { name: /Average progress/ })
    fireEvent.click(header)
    expect(names()).toEqual(['Cy Three', 'Ana One', 'Ben Two'])
    fireEvent.click(header)
    expect(names()).toEqual(['Ana One', 'Cy Three', 'Ben Two'])
  })

  it('opens and closes a mentee with module progress and attempts', async () => {
    vi.mocked(getMentorMenteeDirectory).mockResolvedValue(directory)
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'View progress of Ana One' }))
    expect(screen.getByRole('heading', { name: 'Cord prolapse' })).toBeTruthy()
    expect(screen.getByText('70%')).toBeTruthy()
    expect(screen.getByText('Failed')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back to mentees' }))
    expect(screen.queryByRole('heading', { name: 'Cord prolapse' })).toBeNull()
  })

  it('opens the mentee named in the address', async () => {
    vi.mocked(getMentorMenteeDirectory).mockResolvedValue(directory)
    open('/emonc/mentor/mentees?mentee=m3')
    expect(await screen.findByRole('heading', { name: 'Cy Three' })).toBeTruthy()
  })

  it('loads again after an error', async () => {
    vi.mocked(getMentorMenteeDirectory).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(directory)
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Ana One')).toBeTruthy()
  })
})

describe('LearningPlanPage', () => {
  it('shows mentee and module progress and links to the mentee', async () => {
    vi.mocked(getMentorLearningPlans).mockResolvedValue({
      progressAvailable: true,
      warnings: [],
      plans: [
        {
          id: 'c1', title: 'Cohort A Learning Plan', cohortId: 'c1', cohortName: 'Cohort A', facility: null,
          startDate: null, endDate: null, status: 'Active', description: null, sessions: [],
          modules: [{ id: 't1', title: 'Cord prolapse', description: null, sectionsCount: 2, progress: { averageProgress: 60, completedMentees: 1, trackedMentees: 3 } }],
          mentees: [{ id: 'm1', name: 'Ana One', averageProgress: 60, completedModules: 0, totalModules: 1, status: 'In progress' }],
          averageMenteeProgress: 60, menteesCount: 2, modulesAvailable: true, sessionsAvailable: true,
        },
      ],
    })
    render(<MemoryRouter initialEntries={['/emonc/mentor/learning-plan?cohort=c1']}><LearningPlanPage title="Plans" /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Cohort A' })).toBeTruthy()
    expect(screen.getByText('1 of 3')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Mentees' }))
    expect(screen.getByRole('link', { name: 'Ana One' }).getAttribute('href')).toBe('/emonc/mentor/mentees?mentee=m1')
    expect(screen.getByText(/1 active mentee has no progress record/)).toBeTruthy()
  })
})
