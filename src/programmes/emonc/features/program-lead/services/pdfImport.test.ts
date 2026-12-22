import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'

import { presentationFromPages, sectionCandidates, tidyTitle } from './pdfImport.ts'
import type { PdfPageContent } from './pdfImport.ts'
import { planSplit, splitPdf } from './splitPdf.ts'

const page = (number: number, title: string, lines: string[] = [title], links: PdfPageContent['links'] = []): PdfPageContent => ({
  number,
  title,
  lines,
  links,
})

const cordProlapse = [
  page(1, 'MODULE 4', ['MODULE 4', 'MANAGEMENT OF CORD PROLAPSE', '(10 minutes)']),
  page(2, 'Introduction'),
  page(3, 'Risk factors for cord prolapse'),
  page(4, 'Diagnosis'),
  page(5, 'Video', ['Video', '1. Knee-chest position', 'See https://youtu.be/foSCUlDlgwA'], [
    { url: 'https://www.youtube.com/watch?v=XlkKBk4ZCNM', label: '1. Knee-chest position' },
    { url: 'https://www.health.go.ke', label: 'Ministry of Health' },
  ]),
  page(6, 'Introduction'),
]

describe('presentationFromPages', () => {
  it('reads the cover, the slide titles and the video links', () => {
    const result = presentationFromPages('Module 4.pdf', cordProlapse)

    expect(result.moduleLabel).toBe('Module 4')
    expect(result.title).toBe('Management of cord prolapse')
    expect(result.durationMinutes).toBe(10)
    expect(result.slides.map((slide) => slide.title)).toEqual([
      'Module 4',
      'Introduction',
      'Risk factors for cord prolapse',
      'Diagnosis',
      'Video',
      'Introduction',
    ])
    expect(result.videos).toEqual([
      { url: 'https://www.youtube.com/watch?v=XlkKBk4ZCNM', title: '1. Knee-chest position', slideNumber: 5 },
      { url: 'https://youtu.be/foSCUlDlgwA', title: 'Video on slide 5', slideNumber: 5 },
    ])
    expect(sectionCandidates(result).map((slide) => slide.number)).toEqual([2, 3, 4, 5])
  })

  it('reads "Module 2: Title" written on one line', () => {
    const result = presentationFromPages('m2.pdf', [page(1, 'Module 2: Prolonged labour', ['Module 2: Prolonged labour'])])
    expect([result.moduleLabel, result.title]).toEqual(['Module 2', 'Prolonged labour'])
  })

  it('refuses an empty PDF', () => {
    expect(() => presentationFromPages('empty.pdf', [])).toThrow('No pages were found')
  })

  it('lowers shouting titles but leaves normal ones alone', () => {
    expect(tidyTitle('~RESPECTFUL  MATERNITY CARE')).toBe('Respectful maternity care')
    expect(tidyTitle('Use of the LCG')).toBe('Use of the LCG')
  })
})

describe('planSplit', () => {
  it('gives each section the slides up to the next section, the first one with the cover', () => {
    expect(planSplit([{ title: 'Diagnosis', slideNumber: 4 }, { title: 'Introduction', slideNumber: 2 }], 6)).toEqual({
      problem: null,
      ranges: [
        { title: 'Introduction', firstPage: 1, lastPage: 3 },
        { title: 'Diagnosis', firstPage: 4, lastPage: 6 },
      ],
    })
  })

  it('refuses a section outside the PDF', () => {
    expect(planSplit([{ title: 'Late', slideNumber: 9 }], 6).problem).toBe('A ticked section is not in this PDF.')
  })
})

describe('splitPdf', () => {
  it('makes one PDF per section with the right pages', async () => {
    const document = await PDFDocument.create()
    for (let index = 0; index < 5; index += 1) document.addPage([960 + index, 540])
    const source = new Blob([(await document.save()).slice().buffer as ArrayBuffer])

    const parts = await splitPdf(
      source,
      [
        { title: 'Introduction', firstPage: 1, lastPage: 2 },
        { title: 'Diagnosis', firstPage: 3, lastPage: 5 },
      ],
      'Module 4 cord prolapse.pdf',
    )

    expect(parts.map((part) => part.name)).toEqual(['Module-4-cord-prolapse-section-1.pdf', 'Module-4-cord-prolapse-section-2.pdf'])
    const widths = await Promise.all(
      parts.map(async (part) => (await PDFDocument.load(await part.arrayBuffer())).getPages().map((item) => item.getWidth())),
    )
    expect(widths).toEqual([[960, 961], [962, 963, 964]])
  })
})
