
import { Button, Tag } from '@carbon/react'

import type { MentorLearningResource } from '../../types/mentor.types'

interface MentorResourceDetailsProps {
  resource: MentorLearningResource
  onClose: () => void
  onOpen: () => void
  onDownload: () => void
  downloading: boolean
  actionError: string | null
}

export default function MentorResourceDetails({
  resource,
  onClose,
  onOpen,
  onDownload,
  downloading,
  actionError,
}: MentorResourceDetailsProps) {
  const isVideo = resource.type === 'Video'
  const hasExternalUrl =
    isVideo && resource.externalUrl.trim().length > 0
  const canOpen = isVideo ? hasExternalUrl : resource.canDownload
  const canDownload = !isVideo && resource.canDownload

  return (
    <aside className="resource-details" aria-label="Learning material details">
      <header className="resource-details__header">
        <div>
          <span>LEARNING MATERIAL</span>
          <h2>{resource.title}</h2>
        </div>

        <Button kind="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
      </header>

      <div className="resource-details__body">
        <div className="resource-details__type">
          <Tag type="blue">{resource.type}</Tag>
        </div>

        <section className="resource-details__section">
          <h3>Description</h3>
          <p>{resource.description || 'No description provided.'}</p>
        </section>

        <section className="resource-details__section">
          <h3>Training information</h3>
          <dl>
            <div>
              <dt>Training module</dt>
              <dd>{resource.moduleTitle}</dd>
            </div>
          </dl>
        </section>

        <section className="resource-details__section">
          <h3>File information</h3>
          <dl>
            {resource.fileName && (
              <div>
                <dt>File name</dt>
                <dd>{resource.fileName}</dd>
              </div>
            )}

            {resource.fileSize && (
              <div>
                <dt>File size</dt>
                <dd>{resource.fileSize}</dd>
              </div>
            )}
          </dl>
        </section>

        {!canOpen && (
          <div className="resource-details__notice">
            <strong>Learning material unavailable</strong>
            <p>
              {isVideo
                ? 'This video does not currently have an external viewing link.'
                : 'This material does not currently have an available file.'}
            </p>
          </div>
        )}

        {actionError && (
          <div className="resource-details__notice" role="alert">
            <strong>Unable to retrieve learning material</strong>
            <p>{actionError}</p>
          </div>
        )}
      </div>

      <footer className="resource-details__footer">
        {canOpen ? (
          <Button
            kind="primary"
            disabled={downloading}
            onClick={onOpen}
          >
            {downloading
              ? 'Opening...'
              : isVideo
                ? 'Open video'
                : 'Open learning material'}
          </Button>
        ) : (
          <Button kind="primary" disabled>
            Open learning material
          </Button>
        )}

        {canDownload ? (
          <Button
            kind="secondary"
            disabled={downloading}
            onClick={onDownload}
          >
            {downloading ? 'Downloading...' : 'Download'}
          </Button>
        ) : (
          <Button kind="secondary" disabled>
            Download
          </Button>
        )}
      </footer>
    </aside>
  )
}
