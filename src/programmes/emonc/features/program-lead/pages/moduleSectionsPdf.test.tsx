// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ModuleSectionsPage from './ModuleSectionsPage'
import * as sections from '../services/program-lead-module-sections.service'

vi.mock('../services/program-lead-module-sections.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/program-lead-module-sections.service')>()),
  getProgramLeadModuleSectionsData: vi.fn(),
  uploadProgramLeadSectionPdf: vi.fn(),
  removeProgramLeadSectionPdf: vi.fn(),
}))

const mocked = vi.mocked(sections)

// Carbon's Select measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const section = (id: string, order: number, pdf: sections.ProgramLeadModuleSection['pdf']) => ({
  id,
  trainingModuleId: 'module-1',
  title: `Test section ${order}`,
  description: '',
  displayOrder: order,
  isActive: true,
  createdAt: '2026-12-01',
  updatedAt: '2026-12-01',
  pdf,
})

function load(status: 'Draft' | 'Published' = 'Draft') {
  mocked.getProgramLeadModuleSectionsData.mockResolvedValue({
    modules: [{ id: 'module-1', title: 'Test module', status } as never],
    sections: [section('s1', 1, { fileName: 'part-1.pdf', fileSize: 2 * 1024 * 1024 }), section('s2', 2, null)],
  })
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Module sections: section PDFs', () => {
  it('shows each section PDF and says how many are still missing', async () => {
    load()
    render(<ModuleSectionsPage title="Module sections" />)
    expect(await screen.findByText('part-1.pdf')).toBeTruthy()
    expect(screen.getByText('2.0 MB')).toBeTruthy()
    expect(screen.getByText('No PDF')).toBeTruthy()
    expect(screen.getByText(/1 section still needs its PDF/)).toBeTruthy()
  })

  it('uploads a chosen PDF for a section', async () => {
    load()
    mocked.uploadProgramLeadSectionPdf.mockResolvedValue()
    const { container } = render(<ModuleSectionsPage title="Module sections" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Upload a PDF for Test section 2' }))
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['%PDF'], 'part-2.pdf', { type: 'application/pdf' })
    fireEvent.change(input, { target: { files: [file] } })
    await waitFor(() => expect(mocked.uploadProgramLeadSectionPdf).toHaveBeenCalledWith('s2', file))
  })

  it('refuses a file that is not a PDF', async () => {
    load()
    const { container } = render(<ModuleSectionsPage title="Module sections" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Upload a PDF for Test section 2' }))
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['x'], 'notes.docx')] } })
    expect((await screen.findAllByText('Choose a PDF file.')).length).toBeGreaterThan(0)
    expect(mocked.uploadProgramLeadSectionPdf).not.toHaveBeenCalled()
  })

  it('removes a section PDF after confirming', async () => {
    load()
    mocked.removeProgramLeadSectionPdf.mockResolvedValue()
    render(<ModuleSectionsPage title="Module sections" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Remove the PDF from Test section 1' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Remove PDF' }))
    await waitFor(() => expect(mocked.removeProgramLeadSectionPdf).toHaveBeenCalledWith('s1'))
  })

  it('keeps PDFs read-only on a published module', async () => {
    load('Published')
    render(<ModuleSectionsPage title="Module sections" />)
    const upload = await screen.findByRole('button', { name: 'Upload a PDF for Test section 2' })
    expect((upload as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByText(/still needs its PDF/)).toBeNull()
  })
})
