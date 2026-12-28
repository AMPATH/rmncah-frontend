// @vitest-environment jsdom
import { PDFDocument } from 'pdf-lib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../services/program-lead-import.service.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/program-lead-import.service.ts')>()
  return { ...actual, importModule: vi.fn() }
})

// pdf.js needs a real browser; the pages it would read are given here.
vi.mock('../../services/pdfReader.ts', () => ({ readPdfPages: vi.fn() }))

import * as importService from '../../services/program-lead-import.service.ts'
import { readPdfPages } from '../../services/pdfReader.ts'
import ImportPdfModal from './ImportPdfModal'

// Carbon's modal measures itself; the test browser has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const pages = [
  { number: 1, title: 'MODULE 4', lines: ['MODULE 4', 'MANAGEMENT OF CORD PROLAPSE', '(10 minutes)'], links: [] },
  { number: 2, title: 'Risk factors for cord prolapse', lines: ['Risk factors for cord prolapse'], links: [] },
  { number: 3, title: 'Diagnosis', lines: ['Diagnosis'], links: [] },
  {
    number: 4,
    title: 'Videos',
    lines: ['Videos', 'Knee-chest position'],
    links: [{ url: 'https://www.youtube.com/watch?v=XlkKBk4ZCNM', label: 'Knee-chest position' }],
  },
]

async function buildPdf(count: number): Promise<File> {
  const document = await PDFDocument.create()
  for (let index = 0; index < count; index += 1) document.addPage([960, 540])
  const bytes = await document.save()
  return new File([bytes.slice().buffer as ArrayBuffer], 'Module 4 cord prolapse.pdf', { type: 'application/pdf' })
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('ImportPdfModal', () => {
  it('fills the form from the PDF and creates the module with one PDF per section', async () => {
    vi.mocked(readPdfPages).mockResolvedValue(pages)
    vi.mocked(importService.importModule).mockResolvedValue({ moduleId: 'module-1', sections: 2, videos: 1 })
    const onImported = vi.fn()
    render(<ImportPdfModal open onClose={() => {}} onImported={onImported} />)

    fireEvent.change(screen.getByLabelText('Slides PDF'), { target: { files: [await buildPdf(4)] } })
    expect(await screen.findByDisplayValue('Module 4: Management of cord prolapse')).toBeTruthy()
    expect(screen.getByText(/Module 4 cord prolapse.pdf: 4 slides read, 1 video links found/)).toBeTruthy()
    expect((screen.getByLabelText('Estimated duration (minutes, optional)') as HTMLInputElement).value).toBe('10')

    fireEvent.click(screen.getByLabelText('Risk factors for cord prolapse (slide 2)'))
    fireEvent.click(screen.getByLabelText('Videos (slide 4)'))
    expect(screen.getByText('(slides 1–3)')).toBeTruthy()
    expect(screen.getByText('(slide 4)')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Create as draft' }))
    expect(await screen.findByText('Enter the length in minutes for "Knee-chest position".')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Length (minutes)'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create as draft' }))

    await waitFor(() => expect(importService.importModule).toHaveBeenCalled())
    const [plan] = vi.mocked(importService.importModule).mock.calls[0]
    expect(plan.title).toBe('Module 4: Management of cord prolapse')
    expect(plan.durationMinutes).toBe(10)
    expect(plan.sections).toEqual(['Risk factors for cord prolapse', 'Videos'])
    expect(plan.sectionPdfs).toHaveLength(2)
    expect(
      await Promise.all(plan.sectionPdfs.map(async (file) => (await PDFDocument.load(await file.arrayBuffer())).getPageCount())),
    ).toEqual([3, 1])
    expect(plan.videos).toEqual([{ title: 'Knee-chest position', url: 'https://www.youtube.com/watch?v=XlkKBk4ZCNM', minutes: 4 }])
    await waitFor(() =>
      expect(onImported).toHaveBeenCalledWith('"Module 4: Management of cord prolapse" was created as a draft with 2 sections, each with its PDF and 1 video.'),
    )
  })

  it('gives the module one section with the whole PDF when no section is ticked', async () => {
    vi.mocked(readPdfPages).mockResolvedValue(pages)
    vi.mocked(importService.importModule).mockResolvedValue({ moduleId: 'module-2', sections: 1, videos: 0 })
    render(<ImportPdfModal open onClose={() => {}} onImported={() => {}} />)

    fireEvent.change(screen.getByLabelText('Slides PDF'), { target: { files: [await buildPdf(4)] } })
    fireEvent.click(await screen.findByLabelText('Include (slide 4)'))
    fireEvent.click(screen.getByRole('button', { name: 'Create as draft' }))

    await waitFor(() => expect(importService.importModule).toHaveBeenCalled())
    const [plan] = vi.mocked(importService.importModule).mock.calls[0]
    expect(plan.sections).toEqual([])
    expect(plan.sectionPdfs.map((file) => file.name)).toEqual(['Module 4 cord prolapse.pdf'])
    expect(plan.videos).toEqual([])
  })

  it('selects and clears all section slides at once', async () => {
    vi.mocked(readPdfPages).mockResolvedValue(pages)
    render(<ImportPdfModal open onClose={() => {}} onImported={() => {}} />)

    fireEvent.change(screen.getByLabelText('Slides PDF'), { target: { files: [await buildPdf(4)] } })
    const selectAll = (await screen.findByLabelText('Select all slides (0 of 3 selected)')) as HTMLInputElement
    const slides = ['Risk factors for cord prolapse (slide 2)', 'Diagnosis (slide 3)', 'Videos (slide 4)'].map(
      (label) => screen.getByLabelText(label) as HTMLInputElement,
    )

    fireEvent.click(slides[0])
    expect(selectAll.checked).toBe(false)
    expect(selectAll.indeterminate).toBe(true)

    fireEvent.click(selectAll)
    expect(slides.every((slide) => slide.checked)).toBe(true)
    expect(selectAll.checked).toBe(true)
    expect(selectAll.indeterminate).toBe(false)
    expect(screen.getByText('(slides 1–2)')).toBeTruthy()

    fireEvent.click(selectAll)
    expect(slides.some((slide) => slide.checked)).toBe(false)
    expect(screen.getByLabelText('Select all slides (0 of 3 selected)')).toBeTruthy()
  })

  it('asks for a PDF when another kind of file is chosen', async () => {
    render(<ImportPdfModal open onClose={() => {}} onImported={() => {}} />)
    fireEvent.change(screen.getByLabelText('Slides PDF'), { target: { files: [new File(['x'], 'Module 4.pptx')] } })
    expect(await screen.findByText('Choose a PDF file. In PowerPoint, use File, then Save as PDF.')).toBeTruthy()
    expect(readPdfPages).not.toHaveBeenCalled()
  })
})
