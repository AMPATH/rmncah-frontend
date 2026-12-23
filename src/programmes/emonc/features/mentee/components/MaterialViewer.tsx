import { useEffect, useRef, useState } from 'react'
import { Button, ComposedModal, InlineLoading, InlineNotification, ModalBody, ModalFooter, ModalHeader } from '@carbon/react'

import { downloadMaterialFile, saveFile } from '../services/mentee.service.ts'
import { fileKind, isPdf, youtubeId, type ViewableMaterial } from './materialViewer.helpers.ts'
import SlidesViewer from './SlidesViewer'
import { recordSlideSeen, slidesViewed, type SlidesViewed } from '../services/slideProgress.ts'

interface MaterialViewerProps {
  material: ViewableMaterial | null
  onClose: () => void
  // Shown when the material can still be marked done.
  onMarkDone?: () => Promise<void> | void
  markingDone?: boolean
  // For PDF slides: counts the slides opened and calls onAllSeen once every
  // slide has been seen, instead of offering Mark as done.
  trackPages?: { key: string; onAllSeen: () => Promise<void> | void }
  // Where the PDF comes from; the material's download by default.
  loadFile?: () => Promise<Blob>
}

// Shows PDF slides (one at a time) or a YouTube video inside the page, with
// a mark-done action. Slides are not offered for download here.
// Give it a key per material so each one starts fresh.
function MaterialViewer({ material, onClose, onMarkDone, markingDone = false, trackPages, loadFile }: MaterialViewerProps) {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [viewed, setViewed] = useState<SlidesViewed | null>(() => (trackPages ? slidesViewed(trackPages.key) : null))
  const allSeenSent = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)

  const videoId = material && !material.hasFile ? youtubeId(material.externalUrl) : null
  const pdf = material ? isPdf(material) : false

  useEffect(() => {
    if (!material || !pdf) return
    let cancelled = false
    ;(loadFile ? loadFile() : downloadMaterialFile(material.id))
      .then((file) => {
        if (!cancelled) setBlob(file)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'This file could not be opened.')
      })
    return () => {
      cancelled = true
    }
    // A new loadFile comes with each render; the key on the viewer resets it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [material, pdf])

  if (!material) return null

  // Files the browser cannot show (PowerPoint, Word) are downloaded instead.
  const otherFile = material.hasFile && !pdf

  function handlePageShown(page: number, count: number) {
    if (!trackPages) return
    const next = recordSlideSeen(trackPages.key, page, count)
    setViewed(next)
    if (next.percent >= 100 && !allSeenSent.current) {
      allSeenSent.current = true
      void trackPages.onAllSeen()
    }
  }

  async function handleDownload() {
    if (!material || downloading) return
    setDownloading(true)
    setError(null)
    try {
      saveFile(await downloadMaterialFile(material.id), material.fileName)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This file could not be downloaded.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <ComposedModal open size="lg" onClose={onClose} className="mws-viewer" aria-label={material.title}>
      <ModalHeader title={material.title} closeModal={onClose} />
      <ModalBody className="mws-viewer__body">
        {videoId ? (
          <iframe
            className="mws-viewer__frame mws-viewer__frame--video"
            title={material.title}
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : error ? (
          <InlineNotification kind="error" lowContrast hideCloseButton title="That did not work." subtitle={error} />
        ) : otherFile ? (
          <div className="mws-viewer__other">
            <p>
              <strong>{fileKind(material.fileName)} file{fileKind(material.fileName) === 'This' ? ' cannot' : 's cannot'} be shown in the browser.</strong>
            </p>
            <p>Download {material.fileName} to view it, or ask your Programme Lead to add a PDF of it.</p>
          </div>
        ) : blob ? (
          <>
            <SlidesViewer file={blob} title={material.title} onPageShown={trackPages ? handlePageShown : undefined} />
            {trackPages && viewed && viewed.total > 0 && (
              <p className="mws-viewer__progress" role="status">
                {viewed.percent >= 100
                  ? markingDone
                    ? 'All slides viewed. Saving...'
                    : 'All slides viewed. This section is done.'
                  : `Viewed ${viewed.seen} of ${viewed.total} slides (${viewed.percent}%). The section is done when every slide has been opened.`}
              </p>
            )}
          </>
        ) : (
          <InlineLoading description="Opening..." />
        )}
      </ModalBody>
      <ModalFooter>
        {otherFile ? (
          <Button kind="secondary" disabled={downloading} onClick={() => void handleDownload()}>
            {downloading ? 'Downloading...' : 'Download'}
          </Button>
        ) : onMarkDone && !trackPages ? (
          <Button kind="secondary" onClick={onClose}>
            Close
          </Button>
        ) : null}
        {onMarkDone && !trackPages ? (
          <Button kind="primary" disabled={markingDone} onClick={() => void onMarkDone()}>
            {markingDone ? 'Saving...' : 'Mark as done'}
          </Button>
        ) : (
          <Button kind="primary" onClick={onClose}>
            Close
          </Button>
        )}
      </ModalFooter>
    </ComposedModal>
  )
}

export default MaterialViewer
