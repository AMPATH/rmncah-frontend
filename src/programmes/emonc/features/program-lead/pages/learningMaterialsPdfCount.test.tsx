// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { requestFile } from '../../mentee/services/mentee.service.ts'
import LearningMaterialsPage from './LearningMaterialsPage'

vi.mock('../../../../../app/auth/services/authApi.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../app/auth/services/authApi.ts')>()),
  backendRequest: vi.fn(),
}))

vi.mock('../../mentee/services/mentee.service.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../mentee/services/mentee.service.ts')>()),
  requestFile: vi.fn(),
}))

// pdf.js needs a real browser; one page stands in for the slides.
vi.mock('../../mentee/services/pdfPages.ts', () => ({
  openPdf: vi.fn().mockResolvedValue({ pageCount: 5, renderPage: vi.fn().mockResolvedValue(undefined), close: vi.fn() }),
}))

vi.mock('../services/program-lead-training-modules.service.ts', () => ({
  getProgramLeadTrainingModules: vi.fn().mockResolvedValue([
    { id: 'm1', title: 'Module 1', status: 'Draft' },
    { id: 'm2', title: 'Module 2', status: 'Published' },
  ]),
}))

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const count = (label: string) => screen.getByText(label).parentElement?.querySelector('strong')?.textContent

let sectionsFail = false

beforeEach(() => {
  sectionsFail = false
  vi.mocked(backendRequest).mockImplementation(async (path: string) => {
    if (path.includes('/learning-materials/')) {
      const data = path.includes('/m1') ? [{ id: 'v1', title: 'Clip', type: 'VIDEO', trainingModuleId: 'm1', externalUrl: 'https://youtu.be/a', updatedAt: '2026-12-27' }] : []
      return { data: { data, meta: { totalPages: 1 } } } as never
    }
    if (sectionsFail) throw new Error('Sections are unavailable')
    return {
      data: [
        { id: `${path}-1`, title: 'With PDF', fileName: 'a.pdf', trainingModuleId: path.endsWith('m1') ? 'm1' : 'm2' },
        { id: `${path}-2`, title: 'Without PDF', fileName: null, trainingModuleId: 'm1' },
      ],
    } as never
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Learning materials: section PDFs', () => {
  it('counts section PDFs across modules without adding them to the materials total', async () => {
    render(<LearningMaterialsPage title="Learning Materials" />)
    await waitFor(() => expect(count('Section PDFs')).toBe('2'))
    expect(count('Total materials')).toBe('1')
    expect(count('Training videos')).toBe('1')
  })

  it('lists section PDFs in the directory and filters them', async () => {
    render(<LearningMaterialsPage title="Learning Materials" />)
    await waitFor(() => expect(screen.getAllByText('With PDF')).toHaveLength(2))
    expect(screen.queryByText('Without PDF')).toBeNull()
    expect(screen.queryByText('No learning materials found')).toBeNull()
    expect(screen.getByText('3 of 3 items')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Filter by type'), { target: { value: 'SECTION_PDF' } })
    expect(screen.queryByText('Clip')).toBeNull()
    fireEvent.change(screen.getByLabelText('Filter by module'), { target: { value: 'm2' } })
    expect(screen.getAllByText('With PDF')).toHaveLength(1)
    fireEvent.change(screen.getByLabelText('Filter by type'), { target: { value: 'VIDEO' } })
    expect(screen.getByText('No learning materials found')).toBeTruthy()
  })

  it('opens the slides of a published module and not of a draft', async () => {
    vi.mocked(requestFile).mockResolvedValue(new Blob(['pdf']))
    render(<LearningMaterialsPage title="Learning Materials" />)

    fireEvent.click(await screen.findByRole('button', { name: 'View' }))
    expect(await screen.findByText('Slide 1 of 5')).toBeTruthy()
    expect(vi.mocked(requestFile).mock.calls[0][0]).toMatch(/^\/emonc\/module-sections\/.*m2-1\/pdf\/download$/)
    expect(screen.getAllByText('Publish module to view')).toHaveLength(1)
  })

  it('shows why the slides could not be opened', async () => {
    vi.mocked(requestFile).mockRejectedValue(new Error('The requested file was not found.'))
    render(<LearningMaterialsPage title="Learning Materials" />)
    fireEvent.click(await screen.findByRole('button', { name: 'View' }))
    expect(await screen.findByText('The requested file was not found.')).toBeTruthy()
  })

  it('still lists materials and shows a dash when sections cannot be loaded', async () => {
    sectionsFail = true
    render(<LearningMaterialsPage title="Learning Materials" />)
    await waitFor(() => expect(count('Total materials')).toBe('1'))
    expect(count('Section PDFs')).toBe('—')
    expect(screen.getByText(/Section PDFs could not be loaded/)).toBeTruthy()
  })
})
