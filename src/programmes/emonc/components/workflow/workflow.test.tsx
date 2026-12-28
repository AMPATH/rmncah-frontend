// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../services/workflow.service.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/workflow.service.ts')>()
  return {
    ...actual,
    getMenteeHistory: vi.fn(),
    getCountyTransferRequests: vi.fn(),
    getOpenCohorts: vi.fn(),
    reviewTransferRequest: vi.fn(),
    getChallengeActions: vi.fn(),
    createChallengeAction: vi.fn(),
    reviewChallengeAction: vi.fn(),
    deactivateMentor: vi.fn(),
    downloadReport: vi.fn(),
    getCountyFeedbackChallenges: vi.fn(),
  }
})

vi.mock('../../features/mentee/services/mentee.service.ts', () => ({
  saveFile: vi.fn(),
  requestFile: vi.fn(),
}))

import * as service from '../../services/workflow.service.ts'
import * as mentee from '../../features/mentee/services/mentee.service.ts'
import MenteeHistory from './MenteeHistory'
import TransferRequests from './TransferRequests'
import ChallengeActions from './ChallengeActions'
import ReportDownloads from './ReportDownloads'
import DeactivateMentor from './DeactivateMentor'
import FeedbackChallengesReport from './FeedbackChallengesReport'

const mocked = vi.mocked(service)

// Carbon's dialog uses this, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MenteeHistory', () => {
  it('lists every cohort the mentee has been in', async () => {
    mocked.getMenteeHistory.mockResolvedValue([
      {
        id: 'm-1',
        cohortName: 'Test Cohort A',
        facility: 'TEST Facility One',
        mentor: 'Test Mentor',
        status: 'TRANSFERRED',
        assignedAt: '2026-11-01T08:00:00Z',
        pausedAt: '',
        resumedAt: '',
        completedAt: '',
        transferredAt: '2026-12-01T08:00:00Z',
        removedAt: '',
      },
    ])
    render(<MenteeHistory menteeId="mentee-1" menteeName="Test Mentee" onClose={() => {}} />)

    expect(await screen.findByText('Test Cohort A')).toBeTruthy()
    expect(screen.getByText('Transferred')).toBeTruthy()
    expect(screen.getByText(/Joined 1 Nov 2026, transferred 1 Dec 2026/)).toBeTruthy()
    expect(mocked.getMenteeHistory).toHaveBeenCalledWith('mentee-1')
  })
})

describe('TransferRequests', () => {
  const request = {
    id: 'request-1',
    menteeName: 'Test Mentee',
    menteeEmail: 'mentee@example.org',
    currentCohortId: 'cohort-1',
    currentCohort: 'Test Cohort A',
    currentMentor: 'Test Mentor',
    facility: 'TEST Facility One',
    reason: 'RELOCATION',
    description: 'Moving wards.',
    createdAt: '2026-12-10T08:00:00Z',
  }

  it('approves a request by moving the mentee to another open cohort', async () => {
    mocked.getCountyTransferRequests.mockResolvedValueOnce([request]).mockResolvedValueOnce([])
    mocked.getOpenCohorts.mockResolvedValue([
      { id: 'cohort-1', name: 'Test Cohort A', facilityId: 'f1', facility: '', mentorId: 'm1', mentor: '', status: 'ACTIVE' },
      { id: 'cohort-2', name: 'Test Cohort B', facilityId: 'f1', facility: '', mentorId: 'm2', mentor: 'Other Mentor', status: 'ACTIVE' },
      // The backend refuses these two: the same mentor, and another facility.
      { id: 'cohort-3', name: 'Test Cohort C', facilityId: 'f1', facility: '', mentorId: 'm1', mentor: '', status: 'ACTIVE' },
      { id: 'cohort-4', name: 'Test Cohort D', facilityId: 'f2', facility: '', mentorId: 'm3', mentor: '', status: 'ACTIVE' },
    ])
    mocked.reviewTransferRequest.mockResolvedValue(undefined)
    render(<TransferRequests assignmentId="county-place" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }))
    const dialog = screen.getByRole('dialog')
    const select = within(dialog).getByLabelText('Move to cohort') as HTMLSelectElement
    expect(Array.from(select.options).map((option) => option.value)).toEqual(['', 'cohort-2'])

    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve and move' }))
    expect(await within(dialog).findByText('Choose the cohort to move the mentee to.')).toBeTruthy()

    fireEvent.change(select, { target: { value: 'cohort-2' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve and move' }))

    expect(await screen.findByText('Test Mentee was moved to the new cohort.')).toBeTruthy()
    expect(mocked.reviewTransferRequest).toHaveBeenCalledWith(
      'request-1',
      { status: 'APPROVED', approvedCohortId: 'cohort-2', reviewComments: '' },
      'county-place',
    )
    expect(screen.getByText('No requests waiting for review.')).toBeTruthy()
  })

  it('needs a reason to turn a request down', async () => {
    mocked.getCountyTransferRequests.mockResolvedValue([request])
    mocked.getOpenCohorts.mockResolvedValue([])
    render(<TransferRequests assignmentId="county-place" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Turn down' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Turn down' }))
    expect(await within(dialog).findByText('Give the mentee a reason for turning the request down.')).toBeTruthy()
    expect(mocked.reviewTransferRequest).not.toHaveBeenCalled()
  })
})

describe('ChallengeActions', () => {
  const submitted = {
    id: 'action-1',
    title: 'Restock oxytocin',
    description: 'Order and confirm stock.',
    expectedOutcome: '',
    dueDate: '2099-01-10',
    status: 'SUBMITTED_FOR_REVIEW',
    assignedTo: 'Test Mentor',
    submissionNotes: 'Stock received.',
    reviewNotes: '',
  }

  it('gives a new action to the person who reported the challenge', async () => {
    mocked.getChallengeActions.mockResolvedValue([])
    mocked.createChallengeAction.mockResolvedValue(undefined)
    render(
      <ChallengeActions challengeId="challenge-1" assignmentId={null} canAdd assignees={[{ id: 'user-1', name: 'Test Mentor (reported it)' }]} />,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Give an action' }))
    const form = screen.getByRole('form', { name: 'New action' })
    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Restock oxytocin' } })
    fireEvent.change(within(form).getByLabelText('What needs to be done'), { target: { value: 'Order stock.' } })
    fireEvent.change(within(form).getByLabelText('Due date'), { target: { value: '2099-01-10' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Give action' }))

    await waitFor(() =>
      expect(mocked.createChallengeAction).toHaveBeenCalledWith(
        { challengeId: 'challenge-1', assignedToId: 'user-1', title: 'Restock oxytocin', description: 'Order stock.', expectedOutcome: '', dueDate: '2099-01-10' },
        null,
      ),
    )
    expect(await screen.findByText('Action given.')).toBeTruthy()
  })

  it('sends a handed-in action back with notes', async () => {
    mocked.getChallengeActions.mockResolvedValue([submitted])
    mocked.reviewChallengeAction.mockResolvedValue(undefined)
    render(<ChallengeActions challengeId="challenge-1" assignmentId={null} canAdd={false} assignees={[]} />)

    expect(await screen.findByText('Waiting for your review')).toBeTruthy()
    expect(screen.getByText('Stock received.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Send back' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send back' }))
    expect(await within(dialog).findByText('Say what still needs to be done.')).toBeTruthy()

    fireEvent.change(within(dialog).getByLabelText('What still needs to be done'), { target: { value: 'Attach the delivery note.' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send back' }))
    await waitFor(() => expect(mocked.reviewChallengeAction).toHaveBeenCalledWith('action-1', 'NEEDS_REVISION', 'Attach the delivery note.', null))
  })
})

describe('ReportDownloads', () => {
  it('downloads the chosen format with the place header', async () => {
    const blob = new Blob(['pdf'])
    mocked.downloadReport.mockResolvedValue(blob)
    render(
      <ReportDownloads
        assignmentId="county-place"
        fileName="emonc-county-report"
        paths={{ pdf: '/emonc/reports/county/pdf', xlsx: '/emonc/reports/county/export' }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }))
    await waitFor(() => expect(vi.mocked(mentee.saveFile)).toHaveBeenCalledWith(blob, 'emonc-county-report.pdf'))
    expect(mocked.downloadReport).toHaveBeenCalledWith('/emonc/reports/county/pdf', 'county-place')
    expect(screen.getByRole('button', { name: 'Download Excel' })).toBeTruthy()
  })
})

describe('DeactivateMentor', () => {
  it('asks first, then deactivates the account', async () => {
    mocked.deactivateMentor.mockResolvedValue(undefined)
    const onDeactivated = vi.fn()
    render(<DeactivateMentor mentorId="mentor-1" mentorName="Test Mentor" assignmentId="county-place" onDeactivated={onDeactivated} />)

    fireEvent.click(screen.getByRole('button', { name: 'Deactivate account' }))
    expect(mocked.deactivateMentor).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))

    expect(await screen.findByText("Test Mentor's account is deactivated.")).toBeTruthy()
    expect(mocked.deactivateMentor).toHaveBeenCalledWith('mentor-1', 'county-place')
    expect(onDeactivated).toHaveBeenCalled()
  })
})

describe('FeedbackChallengesReport', () => {
  it('shows the county totals and breakdowns', async () => {
    mocked.getCountyFeedbackChallenges.mockResolvedValue({
      totalFeedback: 12,
      pendingFeedbackReview: 3,
      totalChallenges: 5,
      pendingChallengeReview: 2,
      unresolvedChallenges: 4,
      totalChallengeActions: 6,
      overdueChallengeActions: 1,
      challengesByCategory: [{ label: 'SUPPLIES', count: 3 }],
      challengesByStatus: [],
      feedbackByStatus: [{ label: 'SUBMITTED', count: 9 }],
    })
    render(<FeedbackChallengesReport assignmentId="county-place" />)

    expect(await screen.findByText('12')).toBeTruthy()
    expect(screen.getByText('Supplies')).toBeTruthy()
    expect(screen.getAllByText('Nothing recorded.').length).toBe(1)

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } })
    await waitFor(() => expect(mocked.getCountyFeedbackChallenges).toHaveBeenLastCalledWith('county-place', '2026-12-01', ''))
  })
})
