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
import { answer, countyPlace } from './countyTestData'
import OverviewPage from './OverviewPage'

const overviewAnswers: Record<string, unknown> = {
  '/emonc/cohorts/transfers/county': [{ id: 't1' }],
  '/emonc/feedback/county': [
    { id: 'f1', subject: 'Open feedback', status: 'SUBMITTED', category: 'TRAINING', createdAt: '2026-12-01' },
    { id: 'f2', subject: 'Old feedback', status: 'CLOSED', category: 'TRAINING', createdAt: '2026-11-01' },
  ],
  '/emonc/challenges/actions/created-by-me': [
    { status: 'SUBMITTED_FOR_REVIEW', challengeId: 'c1' },
    { status: 'PENDING', challengeId: 'c1' },
  ],
}

function openPage(failing: string[] = []) {
  auth.places = [countyPlace]
  vi.mocked(backendRequest).mockImplementation(((path: string) => {
    if (failing.includes(path)) return Promise.reject(new Error('failed'))
    return path in overviewAnswers ? Promise.resolve({ data: overviewAnswers[path] }) : answer(path)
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
    expect(onNavigate).toHaveBeenCalledWith('/county-mentor/mentees?tab=transfers')
  })

  it('counts mentors with no cohort, and counts each mentee once', async () => {
    openPage()
    const totals = within(await screen.findByRole('region', { name: 'County totals' }))
    expect(totals.getByRole('link', { name: /Mentors/ }).textContent).toBe('Mentors41 with no cohort yet')
    expect(totals.getByRole('link', { name: /Mentees/ }).textContent).toBe('Mentees31 with no cohort yet')
  })

  it('lists mentors with the lowest progress first and no cohort last', async () => {
    openPage()
    const table = within(await screen.findByRole('table'))
    const names = table.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent)
    expect(names).toEqual(['Low Mentor', 'High Mentor', 'Deactivated mentor', 'New Invited'])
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
