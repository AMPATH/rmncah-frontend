import { useEffect, useRef, useState } from 'react'
import { Button, InlineLoading, InlineNotification } from '@carbon/react'
import { ChevronLeft, ChevronRight } from '@carbon/icons-react'

import { openPdf } from '../services/pdfPages.ts'
import type { OpenedPdf } from '../services/pdfPages.ts'

interface SlidesViewerProps {
  file: Blob
  title: string
  // Called each time a slide has been drawn, with its number and the total.
  onPageShown?: (page: number, count: number) => void
}

// Shows a PDF one slide at a time, with Previous and Next, inside the page.
function SlidesViewer({ file, title, onPageShown }: SlidesViewerProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [pdf, setPdf] = useState<OpenedPdf | null>(null)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [drawing, setDrawing] = useState(false)
  const onPageShownRef = useRef(onPageShown)

  useEffect(() => {
    onPageShownRef.current = onPageShown
  })

  useEffect(() => {
    let cancelled = false
    let opened: OpenedPdf | null = null
    openPdf(file)
      .then((result) => {
        opened = result
        if (cancelled) result.close()
        else setPdf(result)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'These slides could not be shown.')
      })
    return () => {
      cancelled = true
      opened?.close()
    }
  }, [file])

  useEffect(() => {
    const canvas = canvasRef.current
    const frame = frameRef.current
    if (!pdf || !canvas || !frame) return
    let cancelled = false
    const width = Math.max(320, Math.min(frame.clientWidth || 960, 1200))
    // Drawing is async, so the "drawing" flag is set from the promise only.
    Promise.resolve()
      .then(() => {
        if (!cancelled) setDrawing(true)
        return pdf.renderPage(page, canvas, width)
      })
      .then(() => {
        if (!cancelled) onPageShownRef.current?.(page, pdf.pageCount)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'This slide could not be shown.')
      })
      .finally(() => {
        if (!cancelled) setDrawing(false)
      })
    return () => {
      cancelled = true
    }
  }, [pdf, page])

  const count = pdf?.pageCount ?? 0

  function go(step: number) {
    setPage((current) => Math.min(Math.max(current + step, 1), Math.max(count, 1)))
  }

  if (error) {
    return <InlineNotification kind="error" lowContrast hideCloseButton title="That did not work." subtitle={error} />
  }

  return (
    <div
      className="mws-slides"
      role="region"
      aria-label={`${title} slides`}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight' || event.key === 'PageDown') go(1)
        if (event.key === 'ArrowLeft' || event.key === 'PageUp') go(-1)
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="mws-slides__frame" ref={frameRef}>
        {!pdf && <InlineLoading description="Opening the slides..." />}
        <canvas ref={canvasRef} className="mws-slides__canvas" aria-label={`Slide ${page} of ${count}`} hidden={!pdf} />
      </div>
      {pdf && (
        <div className="mws-slides__controls">
          <Button kind="secondary" size="sm" renderIcon={ChevronLeft} disabled={page <= 1 || drawing} onClick={() => go(-1)}>
            Previous
          </Button>
          <span className="mws-slides__count" aria-live="polite">
            Slide {page} of {count}
          </span>
          <Button kind="secondary" size="sm" renderIcon={ChevronRight} disabled={page >= count || drawing} onClick={() => go(1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  )
}

export default SlidesViewer
