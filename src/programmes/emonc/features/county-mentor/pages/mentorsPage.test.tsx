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

const report = {
  generatedAt: '',
  county: { id: 'county', name: 'Test County', code: null },
  mentors: [
    { mentor: { id: 'm1', firstName: 'Test', lastName: 'Mentor', email: 'mentor@example.org' }, ...counts },
    { mentor: { id: 'm2' }, ...counts },
  ],
}

const invited = (id: string, firstName: string, extra = {}) => ({
  id,
  firstName,
  lastName: 'Invited',
  email: `${id}@example.org`,
  status: 'ACTIVE',
  createdBy: 'county-1',
  ...extra,
})

function respond(accounts: () => Promise<unknown> = () => Promise.resolve({ data: [] })) {
  vi.mocked(backendRequest).mockImplementation(((path: string) => {
    if (path === '/mentors') return accounts()
    if (path.startsWith('/emonc/mentees')) return Promise.resolve({ data: { data: [{ id: 'm5' }] } })
    return Promise.resolve({ data: report })
  }) as typeof backendRequest)
}

afterEach(cleanup)

describe('MentorsPage', () => {
  it('still opens when a deactivated mentor comes back without a name', async () => {
    respond()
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
  it('adds mentors who accepted but have no cohort yet', async () => {
    respond(() =>
      Promise.resolve({
        data: [
          invited('m1', 'Already'),
          invited('m3', 'New'),
          invited('m4', 'Pending', { status: 'PENDING' }),
          invited('m5', 'Mentee'),
          invited('m6', 'Elsewhere', { createdBy: 'county-2' }),
        ],
      }),
    )
    render(<MentorsPage title="Mentors" />)

    const row = (await screen.findByText('New Invited')).closest('tr') as HTMLElement
    expect(within(row).getByText('No cohort yet')).toBeTruthy()
    expect(screen.getByText('3 of 3 mentors')).toBeTruthy()
    expect(screen.getAllByText('No cohort yet')).toHaveLength(1)
  })

  it('still shows the report when the invited mentors cannot be loaded', async () => {
    respond(() => Promise.reject(new Error('Not allowed')))
    render(<MentorsPage title="Mentors" />)
    expect(await screen.findByText('Test Mentor')).toBeTruthy()
    expect(screen.getByText('2 of 2 mentors')).toBeTruthy()
  })
})
