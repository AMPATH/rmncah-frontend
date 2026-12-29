// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))

import { AuthError, backendRequest } from '../../../../../app/auth/services/authApi.ts'
import CohortSubmission from '../components/cohorts/CohortSubmission'
import type { MyCohort } from '../services/mentor-cohort.service'

const request = vi.mocked(backendRequest)

// Carbon's dialogs use this, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })

const cohort = { id: 'c1', name: 'Day team', status: 'COMPLETED', progressByMentee: { m1: 100, m2: 40 } } as unknown as MyCohort
const submission = (values = {}) => ({
  id: 's1', cohortId: 'c1', status: 'SUBMITTED', notes: null, submittedAt: '2026-12-20T08:00:00Z', cohort: { name: 'Day team' }, ...values,
})

let list: unknown

beforeEach(() => {
  list = []
  request.mockImplementation((async (path: string) => {
    if (path.endsWith('/mine') && list instanceof Error) throw list
    return { data: path.endsWith('/mine') ? list : {} }
  }) as typeof backendRequest)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const show = () => render(<CohortSubmission cohort={cohort} assignmentId="place-1" />)

describe('CohortSubmission', () => {
  it('warns about unfinished mentees and submits the cohort', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Submit to County Mentor' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText('1 of 2 mentees have not finished all their modules.')).toBeTruthy()

    list = [submission()]
    fireEvent.change(dialog.getByLabelText('Notes for the County Mentor (optional)'), { target: { value: 'Done' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Submit to County Mentor' }))

    expect(await screen.findByText('The County Mentor has not reviewed it yet.')).toBeTruthy()
    expect(request).toHaveBeenCalledWith('/emonc/cohorts/c1/submissions', {
      method: 'POST', headers: { 'x-organization-assignment-id': 'place-1' }, body: JSON.stringify({ notes: 'Done' }),
    })
    expect(screen.queryByRole('button', { name: 'Submit to County Mentor' })).toBeNull()
  })

  it('shows why the cohort was returned, from the newest submission', async () => {
    list = [
      submission({ id: 'old', status: 'RETURNED', reviewComments: 'Old comment', submittedAt: '2026-12-01T08:00:00Z' }),
      submission({ status: 'RETURNED', reviewComments: 'Add the last session.' }),
    ]
    show()
    expect(await screen.findByText('Add the last session.')).toBeTruthy()
    expect(screen.queryByText('Old comment')).toBeNull()
    expect(screen.getByRole('button', { name: 'Submit again' })).toBeTruthy()
  })

  it('shows who approved it, and the certificate', async () => {
    list = [submission({ status: 'APPROVED', reviewedBy: { firstName: 'Test', lastName: 'Reviewer' }, certification: { status: 'CERTIFIED', certificateNumber: 'MOH-1', issuedAt: '2026-12-22' } })]
    show()
    expect(await screen.findByText('MOH-1')).toBeTruthy()
    expect(screen.getByText('Approved by').parentElement?.textContent).toBe('Approved byTest Reviewer')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('stays hidden when the backend does not have submissions', async () => {
    list = new AuthError(404, 'Not found')
    const { container } = show()
    await waitFor(() => expect(request).toHaveBeenCalled())
    await Promise.resolve()
    expect(container.textContent).toBe('')
  })
})
