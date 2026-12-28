// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))
vi.mock('../../../../../app/auth/hooks/useAuth', () => {
  const user = {
    id: 'mentor-1',
    places: [
      { organizationAssignmentId: 'place-1', level: 'FACILITY', place: { id: 'f1', name: 'Test Facility' }, roles: [{ code: 'MENTOR', module: 'EMONC' }] },
    ],
  }
  return { useAuth: () => ({ state: { status: 'signedIn', user } }) }
})

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import MyCohortsPage from './MyCohortsPage'

const request = vi.mocked(backendRequest)

// Carbon's tabs and dialogs use these, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
Element.prototype.scrollIntoView = () => {}

const cohort = (id: string, name: string, status: string) => ({
  id, name, status, description: null, startDate: '2099-01-01', endDate: '2099-06-01', facility: { id: 'f1', name: 'Test Facility' },
  memberships: [{ menteeId: 'm1', status: 'ACTIVE' }, { menteeId: 'm2', status: 'REMOVED' }],
})
const progress = (menteeId: string, progressPercentage: string) => ({ menteeId, progressPercentage, assignment: { cohort: { id: 'c1' } } })

let answers: Record<string, unknown>

beforeEach(() => {
  answers = {
    '/emonc/cohorts/mine': [cohort('c1', 'Day team', 'ACTIVE'), cohort('c2', 'Night team', 'DRAFT')],
    '/emonc/progress/mentor': [progress('m1', '60.00'), progress('m1', '20.00'), progress('m2', '100.00')],
  }
  request.mockImplementation(((path: string) =>
    answers[path] instanceof Error ? Promise.reject(answers[path]) : Promise.resolve({ data: answers[path] ?? [] })) as typeof backendRequest)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const sent = (path: string, method: string) => {
  const call = request.mock.calls.find(([called, init]) => called === path && init?.method === method)
  return call && JSON.parse(String(call[1]?.body))
}

describe('MyCohortsPage', () => {
  it('works out progress from the mentees still in the cohort', async () => {
    render(<MyCohortsPage title="My cohorts" />)
    const row = within((await screen.findByRole('button', { name: 'Day team' })).closest('tr')!)
    expect(row.getByText('40%')).toBeTruthy()
    expect(within(screen.getByRole('button', { name: 'Night team' }).closest('tr')!).getByText('Not recorded')).toBeTruthy()
  })

  it('still lists the cohorts when progress cannot be loaded', async () => {
    answers['/emonc/progress/mentor'] = new Error('offline')
    render(<MyCohortsPage title="My cohorts" />)
    expect(await screen.findByRole('button', { name: 'Day team' })).toBeTruthy()
  })

  it('creates a cohort and opens it', async () => {
    answers['/emonc/cohorts'] = { id: 'c3' }
    render(<MyCohortsPage title="My cohorts" />)
    await screen.findByRole('button', { name: 'Day team' })
    fireEvent.click(screen.getByRole('button', { name: 'Create cohort' }))

    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('Cohort name'), { target: { value: 'New team' } })
    fireEvent.change(dialog.getByLabelText('Start date'), { target: { value: '2099-02-01' } })
    fireEvent.change(dialog.getByLabelText('Expected end date'), { target: { value: '2099-01-01' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Create cohort' }))
    expect(dialog.getByText('The end date cannot be before the start date.')).toBeTruthy()

    answers['/emonc/cohorts/mine'] = [cohort('c3', 'New team', 'DRAFT')]
    fireEvent.change(dialog.getByLabelText('Expected end date'), { target: { value: '2099-03-01' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Create cohort' }))

    expect(await screen.findByText('The cohort was created.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'New team' })).toBeTruthy()
    expect(sent('/emonc/cohorts', 'POST')).toEqual({
      name: 'New team', description: '', startDate: '2099-02-01', endDate: '2099-03-01', facilityId: 'f1', mentorId: 'mentor-1',
    })
  })

  it('edits and activates a draft', async () => {
    render(<MyCohortsPage title="My cohorts" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Night team' }))

    fireEvent.click(screen.getByRole('button', { name: 'Edit details' }))
    const form = within(screen.getByRole('dialog'))
    fireEvent.change(form.getByLabelText('Cohort name'), { target: { value: 'Late team' } })
    fireEvent.click(form.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('The cohort was updated.')).toBeTruthy()
    expect(sent('/emonc/cohorts/c2', 'PATCH')).toEqual({ name: 'Late team', description: '', startDate: '2099-01-01', endDate: '2099-06-01' })

    fireEvent.click(screen.getByRole('button', { name: 'Activate cohort' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Activate cohort' }))
    await waitFor(() => expect(sent('/emonc/cohorts/c2/status', 'PATCH')).toEqual({ status: 'ACTIVE' }))
  })
})
