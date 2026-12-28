// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getProgramLeadLearningMaterialsForModule } from '../services/program-lead-learning-materials.service'
import { getProgramLeadModuleSections } from '../services/program-lead-module-sections.service'
import { getProgramLeadTrainingModules } from '../services/program-lead-training-modules.service'
import ModuleLibraryPage from './ModuleLibraryPage'

vi.mock('../services/program-lead-training-modules.service', () => ({ getProgramLeadTrainingModules: vi.fn() }))
vi.mock('../services/program-lead-module-sections.service', () => ({ getProgramLeadModuleSections: vi.fn() }))
vi.mock('../services/program-lead-learning-materials.service', () => ({
  getProgramLeadLearningMaterialsForModule: vi.fn(),
}))

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const pdf = { fileName: 'a.pdf', fileSize: 10 }

async function show(status: 'Draft' | 'Published', pdfs: (typeof pdf | null)[]) {
  vi.mocked(getProgramLeadTrainingModules).mockResolvedValue([
    { id: 'm1', title: 'Maternal resuscitation', description: '', status } as never,
  ])
  vi.mocked(getProgramLeadModuleSections).mockResolvedValue(
    pdfs.map((file, index) => ({ id: `s${index}`, title: `S${index}`, displayOrder: index + 1, isActive: true, pdf: file })) as never,
  )
  vi.mocked(getProgramLeadLearningMaterialsForModule).mockResolvedValue([])

  render(<ModuleLibraryPage title="Module Library" onNavigate={() => {}} />)
  const card = (await screen.findByRole('heading', { name: 'Maternal resuscitation' })).closest('.program-module-library__card')
  return within(card as HTMLElement)
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Module library readiness', () => {
  it('is ready when every section has a PDF, without learning materials', async () => {
    const card = await show('Published', [pdf, pdf])
    expect(card.getByText('Ready')).toBeTruthy()
    expect(card.queryByText(/still need/)).toBeNull()
  })

  it('says how many sections still need a PDF', async () => {
    const card = await show('Published', [pdf, null, null])
    expect(card.getByText('Incomplete content')).toBeTruthy()
    expect(card.getByText('2 sections still need their PDF.')).toBeTruthy()
  })

  it('keeps drafts as drafts and says when there are no sections', async () => {
    const card = await show('Draft', [])
    expect(card.getByText('Draft')).toBeTruthy()
    expect(card.getByText('No sections have been added yet.')).toBeTruthy()
  })
})
