// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../services/program-lead-training-modules.service.ts', () => ({
  createProgramLeadTrainingModule: vi.fn(),
  deleteProgramLeadTrainingModule: vi.fn(),
  getProgramLeadTrainingModules: vi.fn(),
  publishProgramLeadTrainingModule: vi.fn(),
  unpublishProgramLeadTrainingModule: vi.fn(),
  updateProgramLeadTrainingModule: vi.fn(),
}))

import * as service from '../services/program-lead-training-modules.service.ts'
import type { ProgramLeadTrainingModule } from '../services/program-lead-training-modules.service.ts'
import TrainingModulesPage from './TrainingModulesPage'

// Carbon's modal measures itself; the test browser has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const mocked = vi.mocked(service)

function moduleFixture(id: string, title: string, status: ProgramLeadTrainingModule['status']): ProgramLeadTrainingModule {
  return {
    id,
    title,
    description: 'Test module.',
    learningObjectives: null,
    estimatedDurationMinutes: 10,
    status,
    sectionsCount: 1,
    materialsCount: 1,
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
    publishedAt: status === 'Published' ? '2026-12-02T08:00:00Z' : null,
  }
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Deleting training modules', () => {
  it('deletes a draft from its row after asking first', async () => {
    mocked.getProgramLeadTrainingModules
      .mockResolvedValueOnce([moduleFixture('m-1', 'Cord prolapse', 'Draft')])
      .mockResolvedValueOnce([])
    mocked.deleteProgramLeadTrainingModule.mockResolvedValue()
    render(<TrainingModulesPage title="Training modules" onNavigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Delete Cord prolapse' }))
    const dialog = await screen.findByRole('dialog', { name: /Delete "Cord prolapse"\?/ })
    expect(mocked.deleteProgramLeadTrainingModule).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete module' }))
    await waitFor(() => expect(mocked.deleteProgramLeadTrainingModule).toHaveBeenCalledWith('m-1'))
    expect(mocked.unpublishProgramLeadTrainingModule).not.toHaveBeenCalled()
    expect(await screen.findByText('No training modules available')).toBeTruthy()
  })

  it('unpublishes a published module before deleting it', async () => {
    mocked.getProgramLeadTrainingModules.mockResolvedValue([moduleFixture('m-2', 'Shoulder dystocia', 'Published')])
    mocked.unpublishProgramLeadTrainingModule.mockResolvedValue()
    mocked.deleteProgramLeadTrainingModule.mockResolvedValue()
    render(<TrainingModulesPage title="Training modules" onNavigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Delete Shoulder dystocia' }))
    const dialog = await screen.findByRole('dialog', { name: /Delete "Shoulder dystocia"\?/ })
    expect(within(dialog).getByText(/It will be unpublished first/)).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete module' }))
    await waitFor(() => expect(mocked.deleteProgramLeadTrainingModule).toHaveBeenCalledWith('m-2'))
    const unpublishOrder = mocked.unpublishProgramLeadTrainingModule.mock.invocationCallOrder[0]
    const deleteOrder = mocked.deleteProgramLeadTrainingModule.mock.invocationCallOrder[0]
    expect(unpublishOrder).toBeLessThan(deleteOrder)
  })

  it('explains when cohorts still have the module', async () => {
    mocked.getProgramLeadTrainingModules.mockResolvedValue([moduleFixture('m-3', 'Vacuum delivery', 'Published')])
    mocked.unpublishProgramLeadTrainingModule.mockResolvedValue()
    mocked.deleteProgramLeadTrainingModule.mockRejectedValue(new Error('Cannot delete or update a parent row: a foreign key constraint fails'))
    render(<TrainingModulesPage title="Training modules" onNavigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Delete Vacuum delivery' }))
    const dialog = await screen.findByRole('dialog', { name: /Delete "Vacuum delivery"\?/ })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete module' }))

    expect(
      await within(dialog).findByText(
        'This module is given to one or more cohorts. Their mentors must remove it from those cohorts before it can be deleted. The module was unpublished but not deleted.',
      ),
    ).toBeTruthy()
  })
})
