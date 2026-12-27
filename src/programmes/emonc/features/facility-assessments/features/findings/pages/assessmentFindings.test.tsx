// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../data/findings.client')
vi.mock('../../training-needs/pages/FacilityTrainingNeedsPage', () => ({ default: () => null }))

import * as client from '../data/findings.client'
import type { AssessmentFinding, AssessmentRecommendation } from '../data/findings.types'
import type { BackendFacilityAssessment } from '../../../data/assessment-backend.types'
import { testSections } from '../../../data/assessment-test-data'
import AssessmentFindingsPage from './AssessmentFindingsPage'

const finding = (changes: Partial<AssessmentFinding> = {}): AssessmentFinding => ({
  id: 'f1', facilityAssessmentId: 'a1', sectionId: 'drugs', questionId: 'oxytocin', title: 'DR.5: Gap identified', description: 'Answered No',
  source: 'AUTOMATIC', status: 'OPEN', createdAt: '2026-12-01', updatedAt: '2026-12-01', ...changes,
})
const recommendation: AssessmentRecommendation = {
  id: 'r1', findingId: 'f1', title: 'Order oxytocin', description: 'Restock', priority: 'HIGH', status: 'PENDING', targetDate: '2026-01-05', createdAt: '', updatedAt: '',
}
const answers = {
  drugs: { oxytocin: 'NO' },
  equipment: { extractor: { available: 'YES', sufficient: 'NO' } },
  signal: { delivery: { capacity: 'YES', performed: 'YES' } },
}

async function open(recommendations: AssessmentRecommendation[] = []) {
  vi.mocked(client.getAssessmentFindings).mockResolvedValue([finding()])
  vi.mocked(client.getAssessmentRecommendations).mockResolvedValue(recommendations)
  render(
    <AssessmentFindingsPage
      assessment={{ id: 'a1', facilityId: 'x', status: 'SUBMITTED', overallScore: 50 } as BackendFacilityAssessment}
      sections={testSections}
      answersBySection={answers}
      organizationAssignmentId="o1"
      onBack={() => {}}
    />,
  )
  await screen.findByText('Findings register')
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('AssessmentFindingsPage', () => {
  it('lets the mentor edit a gap and add it as a finding', async () => {
    await open()
    // The drugs gap is already recorded, so only the equipment gap is left.
    expect(screen.queryByRole('button', { name: 'Add as finding: Parenteral oxytocin' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Add as finding: Vacuum extractor set' }))
    expect(screen.getByLabelText<HTMLTextAreaElement>('Description').value).toContain('Enough for one month: No')
    fireEvent.change(screen.getByLabelText('Finding title'), { target: { value: 'Only one extractor' } })

    vi.mocked(client.createAssessmentFinding).mockResolvedValue(
      finding({ id: 'f2', sectionId: 'equipment', questionId: 'extractor', title: 'Only one extractor', source: 'MANUAL' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Save finding' }))
    await waitFor(() => expect(screen.getByText(/There are no gaps left/)).toBeTruthy())
    expect(client.createAssessmentFinding).toHaveBeenCalledWith(
      expect.objectContaining({ facilityAssessmentId: 'a1', sectionId: 'equipment', questionId: 'extractor', title: 'Only one extractor' }),
      'o1',
    )
    expect(screen.getByRole('heading', { name: 'Only one extractor' })).toBeTruthy()
  })

  it('keeps the form and its text when saving fails', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Add another finding' }))
    fireEvent.change(screen.getByLabelText('Finding title'), { target: { value: 'Leaking roof' } })
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Maternity ward' } })
    vi.mocked(client.createAssessmentFinding).mockRejectedValue(new Error('offline'))
    fireEvent.click(screen.getByRole('button', { name: 'Save finding' }))
    expect(await screen.findByText('offline')).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('Finding title').value).toBe('Leaking roof')
  })

  it('edits a recommendation and keeps the page visible when it fails', async () => {
    await open([recommendation])
    fireEvent.click(screen.getByRole('button', { name: /^Recommendations/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit recommendation: Order oxytocin' }))
    fireEvent.change(screen.getByLabelText('Recommendation title'), { target: { value: 'Order more oxytocin' } })

    vi.mocked(client.updateAssessmentRecommendation).mockRejectedValueOnce(new Error('offline'))
    fireEvent.click(screen.getByRole('button', { name: 'Save recommendation' }))
    expect(await screen.findByText('offline')).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('Recommendation title').value).toBe('Order more oxytocin')

    vi.mocked(client.updateAssessmentRecommendation).mockResolvedValue({ ...recommendation, title: 'Order more oxytocin' })
    fireEvent.click(screen.getByRole('button', { name: 'Save recommendation' }))
    expect(await screen.findByRole('heading', { name: 'Order more oxytocin' })).toBeTruthy()
    // The old date has passed but was not changed, so it is not sent.
    expect(vi.mocked(client.updateAssessmentRecommendation).mock.lastCall?.[1]).toEqual({
      title: 'Order more oxytocin', description: 'Restock', priority: 'HIGH',
    })
  })

  it('opens the recommendation form from an open finding', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Add recommendation' }))
    expect(screen.getByLabelText('Recommendation title')).toBeTruthy()
  })

  it('warns before marking a finding addressed, then stops new recommendations', async () => {
    await open()
    vi.mocked(client.markAssessmentFindingAddressed).mockResolvedValue(finding({ status: 'ADDRESSED' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Mark addressed' })[0])
    expect(screen.getByText(/cannot be\s+undone/).textContent).toContain('It does not have a recommendation yet.')
    expect(client.markAssessmentFindingAddressed).not.toHaveBeenCalled()

    const buttons = screen.getAllByRole('button', { name: 'Mark addressed' })
    fireEvent.click(buttons[buttons.length - 1])
    expect(await screen.findByText(/This finding is addressed/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Add recommendation' })).toBeNull()
  })
})
