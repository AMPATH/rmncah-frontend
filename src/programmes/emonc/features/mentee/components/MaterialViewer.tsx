import { useEffect, useState } from 'react'
import { Button, ComposedModal, InlineLoading, InlineNotification, ModalBody, ModalFooter, ModalHeader } from '@carbon/react'

import { downloadMaterialFile, saveFile } from '../services/mentee.service.ts'
import { fileKind, isPdf, youtubeId, type ViewableMaterial } from './materialViewer.helpers.ts'
import SlidesViewer from './SlidesViewer'

interface MaterialViewerProps {
  material: ViewableMaterial | null
  onClose: () => void
  // Shown when the material can still be marked done.
  onMarkDone?: () => Promise<void> | void
  markingDone?: boolean
}

// Shows PDF slides (one at a time) or a YouTube video inside the page, with
// a mark-done action. Slides are not offered for download here.
// Give it a key per material so each one starts fresh.
function MaterialViewer({ material, onClose, onMarkDone, markingDone = false }: MaterialViewerProps) {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)

  const videoId = material && !material.hasFile ? youtubeId(material.externalUrl) : null
  const pdf = material ? isPdf(material) : false

  useEffect(() => {
    if (!material || !pdf) return
    let cancelled = false
    downloadMaterialFile(material.id)
      .then((file) => {
        if (!cancelled) setBlob(file)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'This file could not be opened.')
      })
    return () => {
      cancelled = true
    }
  }, [material, pdf])

  if (!material) return null

  // Files the browser cannot show (PowerPoint, Word) are downloaded instead.
  const otherFile = material.hasFile && !pdf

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
          <SlidesViewer file={blob} title={material.title} />
        ) : (
          <InlineLoading description="Opening..." />
        )}
      </ModalBody>
      <ModalFooter>
        {otherFile ? (
          <Button kind="secondary" disabled={downloading} onClick={() => void handleDownload()}>
            {downloading ? 'Downloading...' : 'Download'}
          </Button>
        ) : onMarkDone ? (
          <Button kind="secondary" onClick={onClose}>
            Close
          </Button>
        ) : null}
        {onMarkDone ? (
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
