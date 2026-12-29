// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'

vi.mock('../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))
vi.mock('../../../../../app/auth/hooks/useAuth', async () => {
  const { countyPlace } = await import('./countyTestData')
  const state = { status: 'signedIn', user: { id: 'county-1', places: [countyPlace] } }
  return { useAuth: () => ({ state }) }
})

import { AuthError, backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { answer } from './countyTestData'
import CohortsPage from './CohortsPage'

const request = vi.mocked(backendRequest)
const PATH = '/emonc/cohorts/submissions'

// Carbon's tabs use these, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
Element.prototype.scrollIntoView = () => {}

const submission = (id: string, cohortId: string, status: string, values = {}) => ({
  id, cohortId, status, submittedAt: '2026-12-20T08:00:00Z', cohort: { name: `Cohort ${cohortId}`, mentor: { firstName: 'High', lastName: 'Mentor' } }, ...values,
})

let list: unknown

beforeEach(() => {
  list = [submission('s1', 'high', 'SUBMITTED'), submission('s2', 'low', 'APPROVED', { reviewedBy: { firstName: 'Test', lastName: 'Reviewer' } })]
  request.mockImplementation((async (path: string) => {
    if (path !== `${PATH}/county`) return answer(path)
    if (list instanceof Error) throw list
    return { data: list }
  }) as typeof backendRequest)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

async function openTab() {
  render(<CohortsPage title="Cohorts" />)
  fireEvent.click(await screen.findByRole('tab', { name: 'Submitted cohorts (1)' }))
}

const sent = (path: string) => {
  const call = request.mock.calls.find(([called, init]) => called === path && init?.method === 'PATCH')
  return call && JSON.parse(String(call[1]?.body))
}

describe('Submitted cohorts', () => {
  it('needs a reason to return a cohort', async () => {
    await openTab()
    fireEvent.click(screen.getByRole('button', { name: 'Return' }))
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: 'Return to mentor' }))
    expect(await dialog.findByText('Write what the mentor needs to correct.')).toBeTruthy()
    expect(sent(`${PATH}/s1/review`)).toBeUndefined()

    fireEvent.change(dialog.getByLabelText('What needs to be corrected?'), { target: { value: 'Add the last session.' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Return to mentor' }))
    expect(await screen.findByText('Cohort high was returned to the mentor.')).toBeTruthy()
    expect(sent(`${PATH}/s1/review`)).toEqual({ status: 'RETURNED', reviewComments: 'Add the last session.' })
  })

  it('approves a cohort', async () => {
    await openTab()
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve cohort' }))
    expect(await screen.findByText('Cohort high was approved.')).toBeTruthy()
    expect(sent(`${PATH}/s1/review`)).toEqual({ status: 'APPROVED' })
  })

  it('records the certificate of an approved cohort', async () => {
    await openTab()
    expect(screen.getByText('by Test Reviewer')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Record certification' }))
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('Status'), { target: { value: 'CERTIFIED' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await dialog.findByText('Enter the certificate number and the date it was issued.')).toBeTruthy()

    fireEvent.change(dialog.getByLabelText('Certificate number'), { target: { value: 'MOH-1' } })
    fireEvent.change(dialog.getByLabelText('Date issued'), { target: { value: '2026-12-01' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The certification of High Mentor was saved.')).toBeTruthy()
    expect(sent(`${PATH}/s2/certification`)).toEqual({ status: 'CERTIFIED', certificateNumber: 'MOH-1', issuedAt: '2026-12-01' })
  })

  it('shows only the cohort list when the backend does not have submissions', async () => {
    list = new AuthError(404, 'Not found')
    render(<CohortsPage title="Cohorts" />)
    expect(await screen.findByRole('table', { name: 'Cohorts' })).toBeTruthy()
    expect(screen.queryByRole('tab')).toBeNull()
  })
})
