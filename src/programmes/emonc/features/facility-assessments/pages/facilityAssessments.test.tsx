// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

const auth = vi.hoisted(() => ({
  state: {
    status: 'signedIn',
    user: {
      places: [{ organizationAssignmentId: 'o1', level: 'FACILITY', place: { id: 'x', name: 'Test Facility' }, roles: [{ code: 'MENTOR', module: 'EMONC' }] }],
    },
  },
}))
vi.mock('../../../../../app/auth/hooks/useAuth', () => ({ useAuth: () => auth }))
vi.mock('../data/assessment-backend.client')
vi.mock('../features/findings/pages/AssessmentFindingsPage', () => ({
  default: ({ justSubmitted }: { justSubmitted: boolean }) => <p>{justSubmitted ? 'Findings after submitting' : 'Findings'}</p>,
}))

import * as client from '../data/assessment-backend.client'
import type { BackendAssessmentTemplate, BackendFacilityAssessment } from '../data/assessment-backend.types'
import { testSections } from '../data/assessment-test-data'
import FacilityAssessmentsPage from './FacilityAssessmentsPage'

const template = { id: 'template', sections: testSections } as BackendAssessmentTemplate
const draft = {
  id: 'a1', facilityId: 'x', templateId: 'template', status: 'DRAFT', overallScore: null, startedAt: '2026-12-20T06:00:00Z',
  template, facility: { mflCode: '12345' },
} as BackendFacilityAssessment
const saved: Record<string, Record<string, unknown>> = {
  drugs: { oxytocin: 'YES' },
  equipment: { extractor: { available: 'YES' } },
  signal: { delivery: { capacity: 'YES', performed: 'YES' } },
}

const wait = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))

async function openDraft() {
  const router = createMemoryRouter(
    [{ path: '/', element: <FacilityAssessmentsPage title="Facility Assessments" /> }, { path: '/other', element: <p>Other page</p> }],
  )
  render(<RouterProvider router={router} />)
  await wait()
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  await wait()
  return router
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(client.getBackendAssessmentTemplate).mockResolvedValue(template)
  vi.mocked(client.getBackendFacilityAssessmentHistory).mockResolvedValue([draft])
  vi.mocked(client.getBackendAssessment).mockResolvedValue(draft)
  vi.mocked(client.getBackendSectionResponses).mockImplementation(async (_id, sectionId) =>
    Object.entries(saved[sectionId]).map(([questionId, answer]) => ({ questionId, answer }) as never),
  )
  vi.mocked(client.saveBackendSectionResponses).mockResolvedValue({})
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.resetAllMocks()
})

describe('choosing a facility', () => {
  const show = async () => {
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <FacilityAssessmentsPage title="Facility Assessments" /> }])} />)
    await wait()
  }

  it('fills in the only facility and starts with it', async () => {
    vi.mocked(client.getBackendFacilityAssessmentHistory).mockResolvedValue([])
    vi.mocked(client.createBackendAssessment).mockResolvedValue(draft)
    await show()
    expect(screen.queryByLabelText('Facility')).toBeNull()
    expect(screen.getByText('Test Facility')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start assessment' }))
    await wait()
    expect(client.createBackendAssessment).toHaveBeenCalledWith('x', 'o1')
  })

  it('offers the unfinished assessment first and asks before starting another', async () => {
    vi.mocked(client.createBackendAssessment).mockResolvedValue(draft)
    await show()
    expect(screen.getByRole('button', { name: 'Continue assessment' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start another' }))
    expect(client.createBackendAssessment).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Start another assessment?' })).getByRole('button', { name: 'Start another' }))
    await wait()
    expect(client.createBackendAssessment).toHaveBeenCalledTimes(1)
  })

  it('compares the latest score with the visit before', async () => {
    const visit = (id: string, startedAt: string, score: string) =>
      ({ ...draft, id, startedAt, submittedAt: startedAt, status: 'SUBMITTED', overallScore: score }) as unknown as BackendFacilityAssessment
    vi.mocked(client.getBackendFacilityAssessmentHistory).mockResolvedValue([
      visit('old', '2026-10-01T06:00:00Z', '50.00'), visit('new', '2026-12-01T06:00:00Z', '58.16'),
    ])
    await show()
    const totals = within(screen.getByRole('region', { name: 'Assessment totals' }))
    expect(totals.getByText('58.16%')).toBeTruthy()
    expect(totals.getByText('+8.16')).toBeTruthy()
  })

  it('asks a mentor with several facilities to choose', async () => {
    vi.mocked(client.getBackendFacilityAssessmentHistory).mockResolvedValue([])
    const one = auth.state.user
    auth.state.user = { places: [...one.places, { ...one.places[0], organizationAssignmentId: 'o2', place: { id: 'y', name: 'Second Facility' } }] }
    await show()
    auth.state.user = one
    expect(screen.getByRole('button', { name: 'Start assessment' }).hasAttribute('disabled')).toBe(true)
    fireEvent.change(screen.getByLabelText('Facility'), { target: { value: 'y' } })
    expect(screen.getByRole('button', { name: 'Start assessment' }).hasAttribute('disabled')).toBe(false)
  })
})

describe('FacilityAssessmentsPage', () => {
  it('stops a half-answered assessment, then submits it once completed', async () => {
    vi.mocked(client.submitBackendAssessment).mockResolvedValue({ assessment: draft, score: null })
    await openDraft()
    expect(screen.getByText('Only score YES if cold chain is maintained.')).toBeTruthy()
    // Only the question that is not required says so.
    expect(screen.getAllByText('(optional)')).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Submit assessment' }))
    expect(client.submitBackendAssessment).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Vacuum extractor set: Enough for one month' }))
    await wait()

    const choices = screen.getAllByRole('radio', { name: 'Yes' })
    fireEvent.click(choices[choices.length - 1])
    expect(screen.queryByText('Assessment cannot be submitted yet')).toBeNull()
    await wait(1000)
    fireEvent.click(screen.getByRole('button', { name: 'Submit assessment' }))
    await wait()
    expect(client.submitBackendAssessment).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Findings after submitting')).toBeTruthy()
  })

  it('points from a submitted assessment to its findings', async () => {
    const submitted = { ...draft, status: 'SUBMITTED' as const, overallScore: 56, submittedAt: '2026-12-21T06:00:00Z' }
    vi.mocked(client.getBackendAssessment).mockResolvedValue(submitted)
    await openDraft()
    expect(screen.getByText(/Score 56%/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Review findings' }))
    expect(screen.getByText('Findings')).toBeTruthy()
  })

  it('fills in the start date when opened and the end date when submitted', async () => {
    vi.setSystemTime(new Date('2026-12-22T08:00:00Z'))
    const date = (code: string) => ({
      id: code, sectionId: 'profile', code, question: code, type: 'DATE', order: 1, isAnswerable: true, isRequired: code !== 'PROF.END_DATE',
      configuration: { responseType: 'DATE' },
    })
    const profile = {
      ...testSections[0], id: 'profile', code: 'PROFILE', title: 'Facility Profile',
      questions: [date('PROF.DATE'), date('PROF.START_DATE'), date('PROF.END_DATE')],
    }
    vi.mocked(client.getBackendAssessment).mockResolvedValue({ ...draft, template: { ...template, sections: [profile] } })
    vi.mocked(client.getBackendSectionResponses).mockResolvedValue([])
    vi.mocked(client.submitBackendAssessment).mockResolvedValue({ assessment: draft, score: null })
    const savedAnswers = () =>
      Object.fromEntries(vi.mocked(client.saveBackendSectionResponses).mock.lastCall![1].responses.map((item) => [item.questionId, item.answer]))

    await openDraft()
    await wait(1000)
    // The draft was started two days before it was opened here.
    expect(savedAnswers()).toEqual({ 'PROF.DATE': '2026-12-22', 'PROF.START_DATE': '2026-12-20' })
    fireEvent.click(screen.getByRole('button', { name: 'Submit assessment' }))
    await wait()
    expect(savedAnswers()).toMatchObject({ 'PROF.START_DATE': '2026-12-20', 'PROF.END_DATE': '2026-12-22' })
  })

  it('waits longer after each failed save and saves again when it can', async () => {
    vi.mocked(client.saveBackendSectionResponses).mockRejectedValue(new Error('offline'))
    await openDraft()
    fireEvent.click(screen.getByRole('radio', { name: 'No' }))
    await wait(1000)
    expect(client.saveBackendSectionResponses).toHaveBeenCalledTimes(1)
    await wait(4000)
    expect(client.saveBackendSectionResponses).toHaveBeenCalledTimes(1)
    await wait(1500)
    expect(client.saveBackendSectionResponses).toHaveBeenCalledTimes(2)
    await wait(9000)
    expect(client.saveBackendSectionResponses).toHaveBeenCalledTimes(2)

    vi.mocked(client.saveBackendSectionResponses).mockResolvedValue({})
    fireEvent.click(screen.getByRole('button', { name: 'Try again now' }))
    await wait()
    expect(screen.getByText('All changes saved')).toBeTruthy()
  })

  it('lets the mentor leave after a failed save, once they confirm', async () => {
    vi.mocked(client.saveBackendSectionResponses).mockRejectedValue(new Error('offline'))
    await openDraft()
    fireEvent.click(screen.getByRole('radio', { name: 'No' }))
    await wait(1000)
    fireEvent.click(screen.getByRole('button', { name: 'Back to assessments' }))
    fireEvent.click(screen.getByRole('button', { name: 'Leave without saving' }))
    await wait()
    expect(screen.getByText('Assessment history')).toBeTruthy()
  })

  it('holds back a move to another page until the answers are saved', async () => {
    const router = await openDraft()
    fireEvent.click(screen.getByRole('radio', { name: 'No' }))
    await act(async () => { await router.navigate('/other') })
    expect(screen.queryByText('Other page')).toBeNull()
    await wait(1000)
    expect(screen.getByText('Other page')).toBeTruthy()
  })
})
