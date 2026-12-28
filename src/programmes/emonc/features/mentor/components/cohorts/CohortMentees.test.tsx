// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../services/mentor-cohort.service', () => ({
  addMenteeToCohort: vi.fn(),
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
import * as manage from '../../services/mentor-cohort-manage.service.ts'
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

// Carbon's dialog and menu use this, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })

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
    vi.mocked(cohortService.getEligibleMentees).mockResolvedValue([free, busy, paused, finished])
    vi.mocked(cohortService.addMenteeToCohort).mockResolvedValue(undefined as never)
    vi.mocked(workflow.getMenteeHistory).mockImplementation(async (id) => histories[id] as never)
    const onChanged = vi.fn()
    render(<CohortMentees cohortId="cohort-1" assignmentId="assignment-1" canChange progressByMentee={{}} onChanged={onChanged} />)

    await screen.findByText('Only mentees who are not in another cohort are listed.')
    const box = screen.getByRole('combobox', { name: 'Add a mentee' })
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
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
  })

  it('lists active and paused members, and still lets a mentee leave a closed cohort', async () => {
    const member = (id: string, name: string, status: string) => ({ menteeId: id, name, email: `${id}@example.com`, status })
    vi.mocked(manage.getCohortMemberStatuses).mockResolvedValue([
      member('m1', 'Test Mentee', 'ACTIVE'),
      member('m3', 'Paused Mentee', 'PAUSED'),
      member('m4', 'Former Mentee', 'REMOVED'),
    ])
    vi.mocked(cohortService.removeMenteeFromCohort).mockResolvedValue(undefined as never)
    render(
      <CohortMentees cohortId="cohort-1" assignmentId="assignment-1" canChange={false} progressByMentee={{ m1: 40 }} onChanged={() => {}} />,
    )

    expect(await screen.findByText('Test Mentee')).toBeTruthy()
    expect(screen.getByText('40%')).toBeTruthy()
    expect(screen.getByText('Paused Mentee')).toBeTruthy()
    expect(screen.queryByText('Former Mentee')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Test Mentee' }))
    expect(screen.queryByText('Pause')).toBeNull()
    fireEvent.click(await screen.findByText('Remove'))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove mentee' }))
    expect(await screen.findByText('Test Mentee was removed from this cohort.')).toBeTruthy()
    expect(cohortService.removeMenteeFromCohort).toHaveBeenCalledWith('cohort-1', 'm1', 'assignment-1')
  })
})
