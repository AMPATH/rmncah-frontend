import { beforeEach, describe, expect, it, vi } from 'vitest'

import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { importModule, PartialImportError } from './program-lead-import.service.ts'

vi.mock('../../../../../app/auth/services/authApi.ts', () => ({ backendRequest: vi.fn() }))

const pdf = (name: string) => new File(['%PDF-1.4'], name, { type: 'application/pdf' })

describe('importModule', () => {
  beforeEach(() => {
    let sectionNumber = 0
    vi.mocked(backendRequest).mockReset()
    vi.mocked(backendRequest).mockImplementation(async (path: string) => {
      if (path === '/emonc/training-modules') return { data: { id: 'module-1' } } as never
      if (path === '/emonc/module-sections') return { data: { id: `section-${++sectionNumber}` } } as never
      return { data: {} } as never
    })
  })

  it('creates each section and uploads its own PDF, then adds the videos', async () => {
    const result = await importModule({
      title: 'Module 4',
      description: 'Cord prolapse',
      durationMinutes: 10,
      sections: ['Risk factors', 'Management'],
      sectionPdfs: [pdf('part-1.pdf'), pdf('part-2.pdf')],
      videos: [{ title: 'Knee-chest position', url: 'https://youtu.be/abc', minutes: 4 }],
    })

    expect(result).toEqual({ moduleId: 'module-1', sections: 2, videos: 1 })
    const paths = vi.mocked(backendRequest).mock.calls.map(([path]) => path)
    expect(paths).toEqual([
      '/emonc/training-modules',
      '/emonc/module-sections',
      '/emonc/module-sections/section-1/pdf',
      '/emonc/module-sections',
      '/emonc/module-sections/section-2/pdf',
      '/emonc/learning-materials',
    ])
    const upload = vi.mocked(backendRequest).mock.calls[2][1]
    expect(upload?.method).toBe('POST')
    expect((upload?.body as FormData).get('file')).toBeInstanceOf(File)
  })

  it('names the single section after the module when no section is given', async () => {
    await importModule({ title: 'Module 5', description: 'd', durationMinutes: null, sections: [], sectionPdfs: [pdf('all.pdf')], videos: [] })
    const section = vi.mocked(backendRequest).mock.calls[1][1]
    expect(JSON.parse(String(section?.body))).toMatchObject({ trainingModuleId: 'module-1', title: 'Module 5', displayOrder: 1 })
  })

  it('reports which step failed after the module was created', async () => {
    vi.mocked(backendRequest).mockImplementation(async (path: string) => {
      if (path.endsWith('/pdf')) throw new Error('Only PDF files are allowed')
      return { data: { id: path === '/emonc/training-modules' ? 'module-1' : 'section-1' } } as never
    })
    const attempt = importModule({ title: 'M', description: 'd', durationMinutes: null, sections: ['A'], sectionPdfs: [pdf('a.pdf')], videos: [] })
    await expect(attempt).rejects.toBeInstanceOf(PartialImportError)
    await expect(attempt).rejects.toThrow('uploading the PDF for "A" failed: Only PDF files are allowed')
  })
})
