// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))
vi.mock('../../../../../app/auth/hooks/useAuth', async () => {
  const { countyPlace } = await import('./countyTestData')
  const state = { status: 'signedIn', user: { id: 'county-1', places: [countyPlace] } }
  return { useAuth: () => ({ state }) }
})
vi.mock('../components/accounts/CreateMentorMenteeModal', () => ({ default: () => null }))

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { answer } from './countyTestData'
import CohortsPage from './CohortsPage'
import FacilitiesPage from './FacilitiesPage'
import MenteesPage from './MenteesPage'
import MentorsPage from './MentorsPage'

const request = vi.mocked(backendRequest)

const names = (table: HTMLElement) =>
  within(table).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('button')[0].textContent)

// Carbon's tabs use these two, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
Element.prototype.scrollIntoView = () => {}

beforeEach(() => {
  request.mockImplementation(answer as typeof backendRequest)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/')
})

describe('MentorsPage', () => {
  it('lists every mentor of this county, with or without a cohort', async () => {
    render(<MentorsPage title="Mentors" />)
    const table = await screen.findByRole('table', { name: 'Mentors' })
    expect(names(table)).toEqual(['Deactivated mentor', 'High Mentor', 'Low Mentor', 'New Invited'])

    const row = within(table).getByText('New Invited').closest('tr') as HTMLElement
    expect(within(row).getByText('No cohort yet')).toBeTruthy()
    expect(await screen.findByRole('tab', { name: 'Pending invitations (1)' })).toBeTruthy()
  })

  it('opens a mentor, then a cohort, then a mentee, and goes back', async () => {
    render(<MentorsPage title="Mentors" />)
    fireEvent.click(await screen.findByRole('button', { name: 'High Mentor' }))
    expect(screen.getByRole('heading', { level: 1, name: 'High Mentor' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Cohort high' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mentee a' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Mentee a' })).toBeTruthy()

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Way back' })).getByRole('button', { name: 'Mentors' }))
    expect(screen.getByRole('table', { name: 'Mentors' })).toBeTruthy()
  })

  it('offers to deactivate only accounts that are still active', async () => {
    render(<MentorsPage title="Mentors" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Deactivated mentor' }))
    expect(screen.queryByRole('button', { name: 'Deactivate account' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Mentors' }))
    fireEvent.click(screen.getByRole('button', { name: 'Low Mentor' }))
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate account' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))

    expect(await screen.findByText("Low Mentor's account is deactivated.")).toBeTruthy()
    expect(request).toHaveBeenCalledWith('/mentors/m2/deactivate', expect.objectContaining({ method: 'PATCH' }))
  })

  it('still lists the others when the invited people cannot be loaded', async () => {
    request.mockImplementation(((path: string) =>
      path === '/mentors' ? Promise.reject(new Error('Not allowed')) : answer(path)) as typeof backendRequest)
    render(<MentorsPage title="Mentors" />)
    expect(names(await screen.findByRole('table', { name: 'Mentors' }))).toHaveLength(3)
  })
})

describe('MenteesPage', () => {
  it('shows each mentee once, in their current cohort, and those with no cohort', async () => {
    render(<MenteesPage title="Mentees" />)
    const table = await screen.findByRole('table', { name: 'Mentees' })
    expect(names(table)).toEqual(['Mentee a', 'Mentee b', 'Waiting Invited'])
    const row = within(table).getByText('Mentee a').closest('tr') as HTMLElement
    expect(within(row).getByText('Cohort high')).toBeTruthy()
    expect(within(row).getByText('High Mentor')).toBeTruthy()
  })

  it('searches and filters', async () => {
    render(<MenteesPage title="Mentees" />)
    await screen.findByRole('table', { name: 'Mentees' })
    fireEvent.change(screen.getByLabelText('All cohorts'), { target: { value: 'Cohort low' } })
    expect(names(screen.getByRole('table', { name: 'Mentees' }))).toEqual(['Mentee b'])

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nobody' } })
    expect(screen.getByText('Nothing matches your search or filters.')).toBeTruthy()
  })

  it('opens the transfer requests when the overview links to them', async () => {
    window.history.replaceState(null, '', '/?tab=transfers')
    render(<MenteesPage title="Mentees" />)
    const tab = await screen.findByRole('tab', { name: 'Transfer requests (0)' })
    expect(tab.getAttribute('aria-selected')).toBe('true')
  })
})

describe('CohortsPage', () => {
  it('lists the cohorts of this county only, even empty ones', async () => {
    render(<CohortsPage title="Cohorts" />)
    expect(names(await screen.findByRole('table', { name: 'Cohorts' }))).toEqual(['Cohort empty', 'Cohort high', 'Cohort low'])
  })

  it('does not count a mentee who moved to another cohort', async () => {
    render(<CohortsPage title="Cohorts" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Cohort low' }))
    const totals = within(screen.getByRole('region', { name: 'Cohort totals' }))
    expect(totals.getByText('Mentees').parentElement?.textContent).toBe('Mentees1In this cohort')
    // They stay in the list, marked as transferred.
    expect(screen.getByText('Transferred')).toBeTruthy()
  })

  it('says why when the cohorts cannot be loaded', async () => {
    request.mockImplementation(((path: string) =>
      path === '/emonc/cohorts' ? Promise.reject(new Error('Not allowed')) : answer(path)) as typeof backendRequest)
    render(<CohortsPage title="Cohorts" />)
    await waitFor(() => expect(screen.getByText('Not allowed')).toBeTruthy())
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('FacilitiesPage', () => {
  it('lists every facility in the county, even with no cohort', async () => {
    render(<FacilitiesPage title="Facilities" />)
    const table = await screen.findByRole('table', { name: 'Facilities' })
    expect(names(table)).toEqual(['Not reached yet', 'Test Facility'])
    const row = within(table).getByText('Not reached yet').closest('tr') as HTMLElement
    expect(within(row).getByText('No cohort yet')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Test Facility' }))
    expect(names(screen.getByRole('table', { name: 'Cohorts' }))).toEqual(['Cohort empty', 'Cohort high', 'Cohort low'])
  })

  it('says so when only the facilities with a cohort could be loaded', async () => {
    request.mockImplementation(((path: string) =>
      path.startsWith('/facilities') ? Promise.reject(new Error('Not allowed')) : answer(path)) as typeof backendRequest)
    render(<FacilitiesPage title="Facilities" />)
    expect(await screen.findByText('Some facilities are missing')).toBeTruthy()
    expect(names(screen.getByRole('table', { name: 'Facilities' }))).toEqual(['Test Facility'])
  })
})
