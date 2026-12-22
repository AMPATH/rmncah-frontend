// Draws the pages of a PDF onto a canvas, one page at a time, so slides
// can be shown inside the system without the browser's PDF viewer
// (which offers download and print).

export interface OpenedPdf {
  pageCount: number
  renderPage: (pageNumber: number, canvas: HTMLCanvasElement, width: number) => Promise<void>
  close: () => void
}

export async function openPdf(file: Blob): Promise<OpenedPdf> {
  // Loaded only when needed, so pages that never show a PDF stay light.
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const document = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  let current: { cancel: () => void } | null = null

  return {
    pageCount: document.numPages,
    async renderPage(pageNumber, canvas, width) {
      current?.cancel()
      const page = await document.getPage(pageNumber)
      const base = page.getViewport({ scale: 1 })
      const ratio = window.devicePixelRatio || 1
      const viewport = page.getViewport({ scale: (width / base.width) * ratio })

      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      canvas.style.width = `${Math.floor(viewport.width / ratio)}px`
      canvas.style.height = `${Math.floor(viewport.height / ratio)}px`

      const task = page.render({ canvas, viewport })
      current = task
      try {
        await task.promise
      } catch (error) {
        // A newer page was asked for while this one was drawing.
        if ((error as { name?: string }).name !== 'RenderingCancelledException') throw error
      }
    },
    close() {
      current?.cancel()
      void document.loadingTask.destroy()
    },
  }
}
