// Reads the text lines, the title and the links of every page of a PDF with
// pdf.js. Kept apart from pdfImport.ts so the import logic can be tested
// without a browser.

import type { PdfPageContent } from './pdfImport.ts'

interface TextPiece {
  text: string
  x: number
  y: number
  size: number
  width: number
}

export async function readPdfPages(file: Blob): Promise<PdfPageContent[]> {
  // Loaded only when needed, so pages that never show a PDF stay light.
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  let document
  try {
    document = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  } catch {
    throw new Error('This file could not be read. Choose a PDF of the slides.')
  }

  try {
    const pages: PdfPageContent[] = []
    for (let number = 1; number <= document.numPages; number += 1) {
      const page = await document.getPage(number)
      const content = await page.getTextContent()

      const pieces: TextPiece[] = []
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue
        const [a, b, c, d, x, y] = item.transform as number[]
        pieces.push({ text: item.str, x, y, size: Math.hypot(c, d) || Math.hypot(a, b), width: item.width })
      }

      // Pieces on the same height form a line; lines run from the top down.
      const rows: TextPiece[][] = []
      for (const piece of [...pieces].sort((first, second) => second.y - first.y || first.x - second.x)) {
        const row = rows.find((line) => Math.abs(line[0].y - piece.y) < Math.max(2, piece.size * 0.4))
        if (row) row.push(piece)
        else rows.push([piece])
      }
      const lines = rows
        .map((row) =>
          row
            .sort((first, second) => first.x - second.x)
            .map((piece) => piece.text)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim(),
        )
        .filter(Boolean)

      // The title is the text in the largest letters.
      const largest = Math.max(0, ...pieces.map((piece) => piece.size))
      const title = rows
        .filter((row) => row.some((piece) => piece.size >= largest - 1))
        .map((row) => row.filter((piece) => piece.size >= largest - 1).map((piece) => piece.text).join(' '))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()

      // Link areas, named by the words that sit inside them.
      const links: PdfPageContent['links'] = []
      for (const annotation of await page.getAnnotations()) {
        if (annotation.subtype !== 'Link' || typeof annotation.url !== 'string') continue
        const [left, bottom, right, top] = annotation.rect as number[]
        const label = pieces
          .filter((piece) => piece.x < right && piece.x + piece.width > left && piece.y < top && piece.y + piece.size > bottom)
          .map((piece) => piece.text)
          .join(' ')
        links.push({ url: annotation.url, label })
      }

      pages.push({ number, lines, title, links })
      page.cleanup()
    }
    return pages
  } finally {
    void document.loadingTask.destroy()
  }
}
