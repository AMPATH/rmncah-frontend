import { PDFDocument } from 'pdf-lib'

// Cuts a module's PDF into one PDF per section, using the slides the
// Program Lead ticked as section starts.

export interface SectionStart {
  title: string
  slideNumber: number
}

export interface PageRange {
  title: string
  firstPage: number
  lastPage: number
}

export interface SplitPlan {
  ranges: PageRange[]
  // Why the PDF cannot be cut, when it cannot.
  problem: string | null
}

// Works out which pages each section covers: from its first slide to the
// slide before the next section. The first section also takes the cover.
export function planSplit(starts: SectionStart[], pageCount: number): SplitPlan {
  if (starts.length === 0) return { ranges: [], problem: null }

  const ordered = [...starts].sort((a, b) => a.slideNumber - b.slideNumber)
  if (ordered.some((start) => start.slideNumber < 1 || start.slideNumber > pageCount)) {
    return { ranges: [], problem: 'A ticked section is not in this PDF.' }
  }

  const ranges = ordered.map((start, index) => ({
    title: start.title,
    firstPage: index === 0 ? 1 : start.slideNumber,
    lastPage: index + 1 < ordered.length ? ordered[index + 1].slideNumber - 1 : pageCount,
  }))

  if (ranges.some((range) => range.lastPage < range.firstPage)) {
    return { ranges: [], problem: 'Two ticked sections start on the same slide. Untick one of them.' }
  }
  return { ranges, problem: null }
}

// Makes one PDF file per range.
export async function splitPdf(file: Blob, ranges: PageRange[], baseName: string): Promise<File[]> {
  const source = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  const files: File[] = []

  for (const [index, range] of ranges.entries()) {
    const part = await PDFDocument.create()
    const pages = await part.copyPages(
      source,
      Array.from({ length: range.lastPage - range.firstPage + 1 }, (_value, offset) => range.firstPage - 1 + offset),
    )
    pages.forEach((page) => part.addPage(page))
    const bytes = await part.save()
    const safeBase = baseName.replace(/\.pdf$/i, '').replace(/[^\w.-]+/g, '-')
    files.push(new File([bytes.slice().buffer as ArrayBuffer], `${safeBase}-section-${index + 1}.pdf`, { type: 'application/pdf' }))
  }
  return files
}
