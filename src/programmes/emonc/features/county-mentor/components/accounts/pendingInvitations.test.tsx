// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))
vi.mock('../../../../../../app/auth/hooks/useAuth', () => ({
  useAuth: () => ({ state: { status: 'signedIn', user: { id: 'county-1' } } }),
}))

import { backendRequest } from '../../../../../../app/auth/services/authApi.ts'
import PendingInvitations from './PendingInvitations'

const request = vi.mocked(backendRequest)

function account(id: string, extra = {}) {
  return {
    id,
    firstName: 'Test',
    lastName: id,
    email: `${id}@example.org`,
    status: 'PENDING',
    createdBy: 'county-1',
    createdAt: '2026-12-27T08:00:00Z',
    ...extra,
  }
}

const accounts = [
  account('Mentor'),
  account('MenteeOne'),
  account('MenteeTwo'),
  account('Accepted', { status: 'ACTIVE' }),
  account('OtherCounty', { createdBy: 'county-2' }),
]

let resend: () => Promise<unknown>

beforeEach(() => {
  resend = () => Promise.resolve({ data: undefined })
  request.mockImplementation(((path: string) => {
    if (path === '/mentors') return Promise.resolve({ data: accounts })
    // The pending mentees come in two pages.
    if (path.startsWith('/emonc/mentees')) {
      const id = path.endsWith('page=1') ? 'MenteeOne' : 'MenteeTwo'
      return Promise.resolve({ data: { data: [{ id }], pagination: { totalPages: 2 } } })
    }
    return resend()
  }) as typeof backendRequest)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('PendingInvitations', () => {
  it('shows only the pending mentors this county mentor invited', async () => {
    render(<PendingInvitations roleCode="MENTOR" reloadKey={0} />)
    expect(await screen.findByText('Test Mentor')).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('shows the pending mentees from every page', async () => {
    render(<PendingInvitations roleCode="MENTEE" reloadKey={0} />)
    expect(await screen.findByText('Test MenteeOne')).toBeTruthy()
    expect(screen.getByText('Test MenteeTwo')).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('sends a new invitation to the chosen person', async () => {
    render(<PendingInvitations roleCode="MENTEE" reloadKey={0} />)
    const row = await screen.findByRole('listitem', { name: 'Invitation for Test MenteeTwo' })
    fireEvent.click(within(row).getByRole('button', { name: 'Resend invitation' }))
    expect(await screen.findByText('A new invitation was sent to MenteeTwo@example.org.')).toBeTruthy()
    expect(request).toHaveBeenCalledWith('/invitations/MenteeTwo/resend', { method: 'POST' })
  })

  it('says why when the invitation could not be sent, and lets them try again', async () => {
    resend = () => Promise.reject(new Error('Mail server down'))
    render(<PendingInvitations roleCode="MENTOR" reloadKey={0} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Resend invitation' }))
    expect(await screen.findByText('The invitation to Test Mentor was not sent.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Resend invitation' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('shows nothing when no one is pending, and loads again when asked', async () => {
    const all = accounts.splice(0)
    const { rerender } = render(<PendingInvitations roleCode="MENTOR" reloadKey={0} />)
    await waitFor(() => expect(request).toHaveBeenCalledTimes(3))
    expect(screen.queryByText('Pending invitations')).toBeNull()

    accounts.push(...all)
    rerender(<PendingInvitations roleCode="MENTOR" reloadKey={1} />)
    expect(await screen.findByText('Test Mentor')).toBeTruthy()
  })
})
