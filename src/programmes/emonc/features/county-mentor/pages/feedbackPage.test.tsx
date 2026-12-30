// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import FeedbackPage from './FeedbackPage'

const request = vi.mocked(backendRequest)
const person = { id: 'p1', firstName: 'Test', lastName: 'Person', email: 'person@example.org' }

const feedback = (id: string, subject: string, status: string) => ({
  id, subject, status, description: 'Some text.', category: 'TRAINING', submittedBy: person, createdAt: '2026-12-01',
})
const challenge = (id: string, title: string, status: string) => ({
  id, title, status, description: 'Some text.', category: 'EQUIPMENT', priority: 'HIGH', reportedById: 'p1', reportedBy: person, createdAt: '2026-12-01',
})

let answers: Record<string, unknown>

// Carbon's tabs and dialogs use these two, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
Element.prototype.scrollIntoView = () => {}

beforeEach(() => {
  answers = {
    '/emonc/feedback/county': [feedback('f1', 'Answered', 'RESPONDED'), feedback('f2', 'Waiting', 'SUBMITTED')],
    '/emonc/challenges/county': [challenge('c1', 'Broken equipment', 'IN_PROGRESS')],
    '/emonc/challenges/actions/created-by-me': [{ status: 'SUBMITTED_FOR_REVIEW', challengeId: 'c1' }],
  }
  request.mockImplementation(((path: string) =>
    path in answers && answers[path] instanceof Error
      ? Promise.reject(answers[path])
      : Promise.resolve({ data: answers[path] ?? [] })) as typeof backendRequest)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/')
})

const sent = (path: string) => {
  const call = request.mock.calls.find(([called]) => called === path)
  return call && JSON.parse(String(call[1]?.body))
}

describe('County FeedbackPage', () => {
  it('puts feedback that still needs an answer first', async () => {
    render(<FeedbackPage title="Feedback" />)
    const table = await screen.findByRole('table', { name: 'Feedback' })
    expect(within(table).getAllByRole('button', { name: /Answered|Waiting/ }).map((item) => item.textContent)).toEqual(['Waiting', 'Answered'])
  })

  it('sends a response, but not an empty one', async () => {
    render(<FeedbackPage title="Feedback" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Waiting' }))
    fireEvent.click(screen.getByRole('button', { name: 'Respond' }))
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: 'Send response' }))
    expect(await dialog.findByText('Write a response first.')).toBeTruthy()

    fireEvent.change(dialog.getByLabelText('Your response'), { target: { value: 'Thank you.' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Send response' }))
    expect(await screen.findByText('Your response was sent.')).toBeTruthy()
    expect(sent('/emonc/feedback/county/f2/review')).toEqual({ status: 'RESPONDED', response: 'Thank you.' })
  })

  it('closes feedback only after it has a response', async () => {
    render(<FeedbackPage title="Feedback" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Waiting' }))
    expect(screen.queryByRole('button', { name: 'Close feedback' })).toBeNull()
    cleanup()

    answers['/emonc/feedback/county'] = [{ ...feedback('f1', 'Answered', 'RESPONDED'), response: 'Thank you.' }]
    render(<FeedbackPage title="Feedback" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Answered' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close feedback' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close feedback' }))
    expect(await screen.findByText('The feedback is closed.')).toBeTruthy()
  })

  it('needs to know how a challenge was resolved', async () => {
    window.history.replaceState(null, '', '/?tab=challenges')
    render(<FeedbackPage title="Feedback" />)
    const table = await screen.findByRole('table', { name: 'Challenges' })
    expect(within(table).getByText('Action to check')).toBeTruthy()

    fireEvent.click(within(table).getByRole('button', { name: 'Broken equipment' }))
    fireEvent.click(screen.getByRole('button', { name: 'Review challenge' }))
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(dialog.getByText('Say how it was resolved first.')).toBeTruthy()

    fireEvent.change(dialog.getByLabelText('How was it resolved?'), { target: { value: 'Replaced.' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(sent('/emonc/challenges/county/c1/review')).toEqual({ status: 'RESOLVED', priority: 'HIGH', resolutionSummary: 'Replaced.' }),
    )
  })

  it('still shows feedback when the challenges cannot be loaded', async () => {
    answers['/emonc/challenges/county'] = new Error('Not allowed')
    render(<FeedbackPage title="Feedback" />)
    expect(await screen.findByText('Challenges: Not allowed')).toBeTruthy()
    expect(screen.getByRole('table', { name: 'Feedback' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Challenges (–)' })).toBeTruthy()
  })
})
