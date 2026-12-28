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
import FeedbackPage from './FeedbackPage'

const request = vi.mocked(backendRequest)

// Carbon's tabs and dialogs use these, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
Element.prototype.scrollIntoView = () => {}

const challenge = (id: string, title: string, status: string) => ({
  id, title, status, description: 'Details', category: 'EQUIPMENT', priority: 'HIGH', facilityId: 'f1', facility: { id: 'f1', name: 'Test Facility' },
  cohortId: null, cohort: null, trainingModuleId: null, trainingModule: null, reviewNotes: null, resolutionSummary: null, createdAt: '2026-12-01T08:00:00Z',
})
const action = (id: string, title: string, status: string) => ({
  id, title, status, challengeId: 'ch1', challenge: { id: 'ch1', title: 'Broken pump' }, description: 'Ask for a price', expectedOutcome: null,
  dueDate: '2020-01-01', completionNotes: null, reviewNotes: null, submittedAt: null,
})

let answers: Record<string, unknown>

beforeEach(() => {
  answers = {
    '/emonc/challenges/mine': [challenge('ch2', 'Power cuts', 'RESOLVED'), challenge('ch1', 'Broken pump', 'REPORTED')],
    '/emonc/feedback/mine': [
      { id: 'fb1', subject: 'More practice', description: 'Please', category: 'TRAINING', status: 'RESPONDED', response: 'We will add a day.', cohortId: 'c1', trainingModuleId: 't1', createdAt: '2026-12-01T08:00:00Z' },
    ],
    '/emonc/challenges/actions/assigned-to-me': [action('a1', 'Order a pump', 'PENDING'), action('a2', 'Call the store', 'COMPLETED')],
    '/emonc/cohorts/mine': [{ id: 'c1', name: 'Day team', status: 'ACTIVE', facility: { id: 'f1', name: 'Test Facility' } }],
    '/emonc/cohort-module-assignments/c1/modules': [{ id: 'as1', trainingModule: { id: 't1', title: 'Cord prolapse' } }],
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
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const open = async (name: string) => {
  render(<FeedbackPage title="Feedback" />)
  fireEvent.click(await screen.findByRole('button', { name, hidden: true }))
}

describe('Mentor FeedbackPage', () => {
  it('lists open challenges first and counts overdue actions', async () => {
    render(<FeedbackPage title="Feedback" />)
    await screen.findByRole('button', { name: 'Broken pump' })
    const rows = within(screen.getByRole('table', { name: 'Challenges you reported' })).getAllByRole('row').slice(1)
    expect(rows[0].textContent).toContain('Broken pump')
    expect(screen.getByText('1 overdue')).toBeTruthy()
  })

  it('reports a challenge for the only facility', async () => {
    await open('Report a challenge')
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: 'Report challenge' }))
    expect(dialog.getByText(/Fill in the facility/)).toBeTruthy()
    type('What is the problem?', ' No gloves ')
    type(/What happened/, 'We ran out')
    type('Category', 'EQUIPMENT')
    fireEvent.click(dialog.getByRole('button', { name: 'Report challenge' }))
    expect(await screen.findByText('The challenge was reported to your County Mentor.')).toBeTruthy()
    expect(sent('/emonc/challenges', 'POST')).toEqual({
      facilityId: 'f1', cohortId: null, trainingModuleId: null, category: 'EQUIPMENT', priority: 'MEDIUM', title: 'No gloves', description: 'We ran out',
    })
  })

  it('sends feedback about a module of a cohort', async () => {
    await open('Send feedback')
    await screen.findByRole('option', { name: 'Cord prolapse' })
    type('Module', 't1')
    type('What is it about?', 'TRAINING')
    type('Subject', 'Good')
    type('Your feedback', 'It went well')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Send feedback' }))
    await waitFor(() =>
      expect(sent('/emonc/feedback', 'POST')).toEqual({
        cohortId: 'c1', trainingModuleId: 't1', category: 'TRAINING', subject: 'Good', description: 'It went well',
      }),
    )
  })

  it('only lets a challenge be edited before its review starts', async () => {
    await open('Broken pump')
    expect(screen.getByRole('button', { name: 'Edit challenge' })).toBeTruthy()
    press('Feedback')
    press('Power cuts')
    expect(screen.queryByRole('button', { name: 'Edit challenge' })).toBeNull()
  })

  it('hands in an action from its challenge', async () => {
    await open('Broken pump')
    fireEvent.click(within(screen.getByRole('region', { name: 'Your actions' })).getByRole('button', { name: 'Order a pump' }))
    press('Hand in')
    type('What did you do?', 'Ordered')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hand in' }))
    expect(await screen.findByText(/The action was handed in/)).toBeTruthy()
    expect(sent('/emonc/challenges/actions/a1/submit', 'POST')).toEqual({ completionNotes: 'Ordered' })
  })

  it('shows what the County Mentor did when the Mentor comes back to the page', async () => {
    answers['/emonc/challenges/actions/assigned-to-me'] = []
    await open('Broken pump')
    answers['/emonc/challenges/mine'] = [challenge('ch1', 'Broken pump', 'UNDER_REVIEW')]
    answers['/emonc/challenges/actions/assigned-to-me'] = [action('a1', 'Order a pump', 'PENDING')]
    fireEvent.focus(window)
    expect(await screen.findByRole('region', { name: 'Your actions' })).toBeTruthy()
    expect(screen.getByText('Your County Mentor is looking at it.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit challenge' })).toBeNull()
  })

  it('still shows the other lists when one cannot be loaded', async () => {
    answers['/emonc/feedback/mine'] = new Error('offline')
    render(<FeedbackPage title="Feedback" />)
    expect(await screen.findByRole('button', { name: 'Broken pump' })).toBeTruthy()
    expect(screen.getByText('Feedback: offline')).toBeTruthy()
  })
})
