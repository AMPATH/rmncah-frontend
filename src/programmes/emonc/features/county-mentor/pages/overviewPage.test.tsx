// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'

vi.mock('../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))

const auth = vi.hoisted(() => ({ places: [] as unknown[] }))
vi.mock('../../../../../app/auth/hooks/useAuth', () => ({
  useAuth: () => ({ state: { status: 'signedIn', user: { id: 'county-1', places: auth.places } } }),
}))

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import OverviewPage from './OverviewPage'

const countyPlace = {
  organizationAssignmentId: 'county-place',
  level: 'COUNTY',
  place: { id: 'county', name: 'Test' },
  roles: [{ code: 'COUNTY_MENTOR_RH', module: 'EMONC' }],
  permissions: [],
}

const mentor = (id: string, firstName: string) => ({
  mentor: { id, firstName, lastName: 'Mentor', email: `${id}@example.org` },
  totalCohorts: 1,
  totalMentees: 2,
})

const answers: Record<string, unknown> = {
  '/emonc/reports/county/summary': {
    county: {},
    summary: { totalCohorts: 3, activeCohorts: 2, completedCohorts: 1, totalModules: 4, completedModules: 1, averageProgressPercentage: 40 },
  },
  '/emonc/reports/county/mentors': { county: {}, mentors: [mentor('m1', 'High'), mentor('m2', 'Low')] },
  '/emonc/reports/county/mentees': { county: {}, mentees: [{ id: 'a' }, { id: 'a' }, { id: 'b' }] },
  '/emonc/progress/county': {
    mentorSummaries: [{ mentorId: 'm1', averageProgress: 90 }, { mentorId: 'm2', averageProgress: 10 }],
  },
  '/mentors': [{ id: 'm3', firstName: 'New', lastName: 'Mentor', status: 'ACTIVE', createdBy: 'county-1' }],
  '/emonc/cohorts/transfers/county': [{ id: 't1' }],
  '/emonc/feedback/county': [
    { id: 'f1', subject: 'Open feedback', status: 'SUBMITTED', category: 'TRAINING', createdAt: '2026-12-01' },
    { id: 'f2', subject: 'Old feedback', status: 'CLOSED', category: 'TRAINING', createdAt: '2026-11-01' },
  ],
  '/emonc/challenges/county': [],
  '/emonc/challenges/actions/created-by-me': [{ status: 'SUBMITTED_FOR_REVIEW' }, { status: 'PENDING' }],
}

function openPage(failing: string[] = []) {
  auth.places = [countyPlace]
  vi.mocked(backendRequest).mockImplementation(((path: string) => {
    if (failing.includes(path)) return Promise.reject(new Error('failed'))
    if (path.startsWith('/emonc/mentees')) return Promise.resolve({ data: { data: [] } })
    return Promise.resolve({ data: answers[path] })
  }) as typeof backendRequest)
  const onNavigate = vi.fn()
  render(<OverviewPage title="Overview" onNavigate={onNavigate} />)
  return onNavigate
}

afterEach(cleanup)

describe('County Mentor OverviewPage', () => {
  it('shows only what is waiting, and opens the page that handles it', async () => {
    const onNavigate = openPage()
    // One transfer, one open feedback and one submitted action.
    expect(await screen.findByText('3 waiting')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Transfer requests/ }))
    expect(onNavigate).toHaveBeenCalledWith('/county-mentor/mentees')
  })

  it('counts mentors with no cohort, and counts each mentee once', async () => {
    openPage()
    const totals = within(await screen.findByRole('region', { name: 'County totals' }))
    expect(totals.getByRole('link', { name: /Mentors/ }).textContent).toBe('Mentors31 with no cohort yet')
    expect(totals.getByRole('link', { name: /Mentees/ }).textContent).toContain('Mentees2')
  })

  it('lists mentors with the lowest progress first and no cohort last', async () => {
    openPage()
    const table = within(await screen.findByRole('table'))
    const names = table.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent)
    expect(names).toEqual(['Low Mentor', 'High Mentor', 'New Mentor'])
  })

  it('never shows failed information as zero or as all done', async () => {
    openPage(['/emonc/cohorts/transfers/county', '/emonc/feedback/county', '/emonc/challenges/actions/created-by-me'])
    expect(await screen.findByText('Some information could not be loaded')).toBeTruthy()
    expect(screen.queryByText('All done')).toBeNull()
    expect(screen.getAllByText('Could not be loaded')).toHaveLength(3)
  })

  it('explains when the account has no county', () => {
    openPage()
    cleanup()
    auth.places = []
    render(<OverviewPage title="Overview" onNavigate={vi.fn()} />)
    expect(screen.getByText('No county assigned')).toBeTruthy()
  })
})
