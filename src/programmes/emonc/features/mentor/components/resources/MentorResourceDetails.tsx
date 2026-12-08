import { Button, Tag } from '@carbon/react'

import type { MentorLearningResource } from '../../types/mentor.types'

interface MentorResourceDetailsProps {
  resource: MentorLearningResource
  onClose: () => void
}

export default function MentorResourceDetails({
  resource,
  onClose,
}: MentorResourceDetailsProps) {
  const hasFile = resource.resourceUrl.trim().length > 0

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

            {resource.sectionTitle && (
              <div>
                <dt>Module section</dt>
                <dd>{resource.sectionTitle}</dd>
              </div>
            )}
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

        {!hasFile && (
          <div className="resource-details__notice">
            <strong>Learning file not connected</strong>
            <p>
              This material is listed in the published curriculum, but
              it does not currently have a resource URL.
            </p>
          </div>
        )}
      </div>

      <footer className="resource-details__footer">
        {hasFile ? (
          <>
            <a
              className="resource-details__link"
              href={resource.resourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open learning material
            </a>
            <a
              className="resource-details__link resource-details__link--secondary"
              href={resource.resourceUrl}
              download={resource.fileName || true}
            >
              Download
            </a>
          </>
        ) : (
          <>
            <Button kind="primary" disabled>
              Open learning material
            </Button>
            <Button kind="secondary" disabled>
              Download
            </Button>
          </>
        )}
      </footer>
    </aside>
  )
}
