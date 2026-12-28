// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'

vi.mock('../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))
vi.mock('../../../../../app/auth/hooks/useAuth', () => {
  const place = {
    organizationAssignmentId: 'county-place',
    level: 'COUNTY',
    place: { id: 'county', name: 'Test County' },
    roles: [{ code: 'COUNTY_MENTOR_RH', module: 'EMONC' }],
    permissions: [],
  }
  const state = { status: 'signedIn', user: { id: 'county-1', places: [place] } }
  return { useAuth: () => ({ state }) }
})
vi.mock('../components/accounts/PendingInvitations', () => ({ default: () => null }))
vi.mock('../components/accounts/CreateMentorMenteeModal', () => ({ default: () => null }))

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import MentorsPage from './MentorsPage'

const counts = {
  totalCohorts: 1,
  activeCohorts: 1,
  completedCohorts: 0,
  totalMentees: 2,
  activeMentees: 2,
  completedMentees: 0,
  totalAssessmentAttempts: 0,
  passedAttempts: 0,
  failedAttempts: 0,
}

afterEach(cleanup)

describe('MentorsPage', () => {
  it('still opens when a deactivated mentor comes back without a name', async () => {
    vi.mocked(backendRequest).mockResolvedValue({
      data: {
        generatedAt: '',
        county: { id: 'county', name: 'Test County', code: null },
        mentors: [
          { mentor: { id: 'm1', firstName: 'Test', lastName: 'Mentor', email: 'mentor@example.org' }, ...counts },
          { mentor: { id: 'm2' }, ...counts },
        ],
      },
    })
    render(<MentorsPage title="Mentors" />)

    const open = async (name: string) => {
      const row = (await screen.findByText(name)).closest('tr') as HTMLElement
      fireEvent.click(within(row).getByRole('button', { name: 'View mentor' }))
    }

    await open('Test Mentor')
    expect(screen.getByRole('button', { name: 'Deactivate account' })).toBeTruthy()

    await open('Deactivated mentor')
    expect(screen.queryByRole('button', { name: 'Deactivate account' })).toBeNull()
  })
})
