import { useEffect, useState } from 'react'
import { Button, ComposedModal, InlineLoading, InlineNotification, ModalBody, ModalFooter, ModalHeader } from '@carbon/react'

import { downloadMaterialFile, saveFile } from '../services/mentee.service.ts'
import { isPdf, youtubeId, type ViewableMaterial } from './materialViewer.helpers.ts'

interface MaterialViewerProps {
  material: ViewableMaterial | null
  onClose: () => void
  // Shown when the material can still be marked done.
  onMarkDone?: () => Promise<void> | void
  markingDone?: boolean
}

// Shows a PDF or YouTube video inside the page, with download and mark-done actions.
// Give it a key per material so each one starts fresh.
function MaterialViewer({ material, onClose, onMarkDone, markingDone = false }: MaterialViewerProps) {
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const videoId = material && !material.hasFile ? youtubeId(material.externalUrl) : null
  const pdf = material ? isPdf(material) : false

  useEffect(() => {
    if (!material || !pdf) return
    let cancelled = false
    let url: string | null = null
    downloadMaterialFile(material.id)
      .then((file) => {
        if (cancelled) return
        const typed = file.type === 'application/pdf' ? file : new Blob([file], { type: 'application/pdf' })
        url = URL.createObjectURL(typed)
        setBlob(typed)
        setFileUrl(url)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'This file could not be opened.')
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [material, pdf])

  if (!material) return null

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
        ) : fileUrl ? (
          <iframe className="mws-viewer__frame" title={material.title} src={fileUrl} />
        ) : (
          <InlineLoading description="Opening..." />
        )}
      </ModalBody>
      <ModalFooter>
        {blob ? (
          <Button kind="secondary" onClick={() => saveFile(blob, material.fileName)}>
            Download
          </Button>
        ) : material.externalUrl ? (
          <Button kind="secondary" href={material.externalUrl} target="_blank" rel="noopener noreferrer">
            Open on YouTube
          </Button>
        ) : (
          <Button kind="secondary" onClick={onClose}>
            Close
          </Button>
        )}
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
