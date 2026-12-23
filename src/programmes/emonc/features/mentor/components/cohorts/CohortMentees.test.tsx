// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../../../../../app/auth/hooks/useAuth', () => ({
  useAuth: () => ({ state: { status: 'signedIn', user: { id: 'mentor-1' } } }),
}))
vi.mock('../../services/mentor-cohort.service', () => ({
  addMenteeToCohort: vi.fn(),
  findMentorAssignmentId: () => 'assignment-1',
  getCohortMentees: vi.fn(),
  getEligibleMentees: vi.fn(),
  removeMenteeFromCohort: vi.fn(),
}))
vi.mock('../../services/mentor-cohort-manage.service.ts', () => ({
  getCohortMemberStatuses: vi.fn().mockResolvedValue([]),
  pauseMentee: vi.fn(),
  resumeMentee: vi.fn(),
}))
vi.mock('../../../../services/workflow.service.ts', () => ({ getMenteeHistory: vi.fn() }))

import * as cohortService from '../../services/mentor-cohort.service'
import * as workflow from '../../../../services/workflow.service.ts'
import { addableMentees, isFreeToJoin } from '../../services/cohortAvailability.ts'
import CohortMentees from './CohortMentees'

const person = (id: string, firstName: string) => ({ id, firstName, lastName: 'Mentee', email: `${id}@example.com` })
const free = person('m1', 'Test')
const busy = person('m2', 'Busy')
const paused = person('m3', 'Paused')
const finished = person('m4', 'Finished')

const histories: Record<string, { status: string }[]> = {
  m1: [],
  m2: [{ status: 'ACTIVE' }],
  m3: [{ status: 'PAUSED' }],
  m4: [{ status: 'COMPLETED' }, { status: 'REMOVED' }],
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('mentees who can join a cohort', () => {
  it('leaves out mentees with an active or paused membership', async () => {
    expect(isFreeToJoin([{ status: 'completed' }])).toBe(true)
    expect(isFreeToJoin([{ status: 'paused' }])).toBe(false)
    const list = await addableMentees([free, busy, paused, finished], async (id) => histories[id])
    expect(list.map((mentee) => mentee.id)).toEqual(['m1', 'm4'])
  })

  it('keeps a mentee whose history could not be loaded', async () => {
    const list = await addableMentees([free], async () => Promise.reject(new Error('offline')))
    expect(list).toEqual([free])
  })
})

describe('CohortMentees', () => {
  it('offers only free mentees in a dropdown and adds the chosen one', async () => {
    vi.mocked(cohortService.getCohortMentees).mockResolvedValue([])
    vi.mocked(cohortService.getEligibleMentees).mockResolvedValue([free, busy, paused, finished])
    vi.mocked(cohortService.addMenteeToCohort).mockResolvedValue(undefined as never)
    vi.mocked(workflow.getMenteeHistory).mockImplementation(async (id) => histories[id] as never)
    const onAdded = vi.fn()
    render(<CohortMentees cohortId="cohort-1" canAdd onAdded={onAdded} />)

    const box = await screen.findByRole('combobox', { name: 'Choose a mentee' })
    const add = screen.getByRole('button', { name: 'Add mentee' }) as HTMLButtonElement
    expect(add.disabled).toBe(true)

    fireEvent.click(box)
    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'Test Mentee (m1@example.com)',
      'Finished Mentee (m4@example.com)',
    ])

    fireEvent.click(options[0])
    expect(add.disabled).toBe(false)
    fireEvent.click(add)

    await waitFor(() => expect(cohortService.addMenteeToCohort).toHaveBeenCalledWith('cohort-1', 'm1', 'assignment-1'))
    expect(onAdded).toHaveBeenCalled()
  })
})
