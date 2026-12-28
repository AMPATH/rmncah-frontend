// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../services/mentor-cohort-manage.service.ts', () => ({
  changeSessionStatus: vi.fn(),
  deleteSession: vi.fn(),
  getCohortModules: vi.fn(),
  getModuleSessions: vi.fn(),
  getPublishedModules: vi.fn(),
  giveModuleToCohort: vi.fn(),
  removeModuleFromCohort: vi.fn(),
  scheduleSession: vi.fn(),
  updateSession: vi.fn(),
}))

import * as service from '../../services/mentor-cohort-manage.service.ts'
import CohortModules from './CohortModules'

const mocked = vi.mocked(service)

// Carbon's dialog and menu use this, which the test browser does not have.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })

const pph = { assignmentId: 'assignment-1', moduleId: 'module-1', title: 'Postpartum haemorrhage' }
const drill = {
  id: 'session-1',
  title: 'PPH skills drill',
  trainingType: 'PRACTICAL' as const,
  description: '',
  startDate: '2026-12-22',
  startTime: '09:00',
  endDate: '2026-12-22',
  endTime: '11:00',
  venue: 'Skills lab',
  notes: '',
  status: 'PLANNED' as const,
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('CohortModules', () => {
  it('gives a published module that the cohort does not have yet', async () => {
    mocked.getCohortModules.mockResolvedValueOnce([pph]).mockResolvedValueOnce([pph, { assignmentId: 'assignment-2', moduleId: 'module-2', title: 'Cord prolapse' }])
    mocked.getPublishedModules.mockResolvedValue([
      { id: 'module-1', title: 'Postpartum haemorrhage' },
      { id: 'module-2', title: 'Cord prolapse' },
    ])
    mocked.getModuleSessions.mockResolvedValue([])
    mocked.giveModuleToCohort.mockResolvedValue(undefined)
    render(<CohortModules cohortId="cohort-1" canChange assignmentId="mentor-place" onChanged={() => {}} />)

    const select = (await screen.findByLabelText('Give a module')) as HTMLSelectElement
    expect(Array.from(select.options).map((option) => option.value)).toEqual(['', 'module-2'])
    fireEvent.change(select, { target: { value: 'module-2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Give module' }))

    await waitFor(() => expect(mocked.giveModuleToCohort).toHaveBeenCalledWith('cohort-1', 'module-2', 'mentor-place'))
    expect(await screen.findByText('"Cord prolapse" was given to this cohort.')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Cord prolapse' })).toBeTruthy()
  })

  it('schedules a session and checks that it ends after it starts', async () => {
    mocked.getCohortModules.mockResolvedValue([pph])
    mocked.getPublishedModules.mockResolvedValue([])
    mocked.getModuleSessions.mockResolvedValue([])
    mocked.scheduleSession.mockResolvedValue(undefined)
    render(<CohortModules cohortId="cohort-1" canChange assignmentId="mentor-place" onChanged={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Schedule session' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'PPH skills drill' } })
    fireEvent.change(within(dialog).getByLabelText('Type'), { target: { value: 'PRACTICAL' } })
    fireEvent.change(within(dialog).getByLabelText('Start date'), { target: { value: '2026-12-22' } })
    fireEvent.change(within(dialog).getByLabelText('End time'), { target: { value: '08:00' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Schedule session' }))
    expect(await within(dialog).findByText('The session must end after it starts.')).toBeTruthy()
    expect(mocked.scheduleSession).not.toHaveBeenCalled()

    fireEvent.change(within(dialog).getByLabelText('End time'), { target: { value: '11:00' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Schedule session' }))
    await waitFor(() =>
      expect(mocked.scheduleSession).toHaveBeenCalledWith(
        'assignment-1',
        expect.objectContaining({ title: 'PPH skills drill', trainingType: 'PRACTICAL', startDate: '2026-12-22', endDate: '2026-12-22', startTime: '09:00', endTime: '11:00' }),
        'mentor-place',
      ),
    )
  })

  it('asks before a session is completed, because that is final', async () => {
    mocked.getCohortModules.mockResolvedValue([pph])
    mocked.getPublishedModules.mockResolvedValue([])
    mocked.getModuleSessions.mockResolvedValue([drill])
    mocked.changeSessionStatus.mockResolvedValue(undefined)
    render(<CohortModules cohortId="cohort-1" canChange assignmentId="mentor-place" onChanged={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Actions for PPH skills drill' }))
    fireEvent.click(await screen.findByText('Mark as completed'))
    expect(mocked.changeSessionStatus).not.toHaveBeenCalled()

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark as completed' }))
    expect(await screen.findByText('"PPH skills drill" is now completed.')).toBeTruthy()
    expect(mocked.changeSessionStatus).toHaveBeenCalledWith('session-1', 'COMPLETED', 'mentor-place')
  })

  it('cannot be changed once the cohort is closed', async () => {
    mocked.getCohortModules.mockResolvedValue([pph])
    mocked.getModuleSessions.mockResolvedValue([drill])
    render(<CohortModules cohortId="cohort-1" canChange={false} assignmentId="mentor-place" onChanged={() => {}} />)

    expect(await screen.findByText('PPH skills drill')).toBeTruthy()
    expect(screen.queryAllByRole('button')).toEqual([])
    expect(mocked.getPublishedModules).not.toHaveBeenCalled()
  })
})
