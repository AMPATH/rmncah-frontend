import { Button, Tag } from '@carbon/react'

import type { MentorLearningResource } from '../../types/mentor.types'

interface ResourceCardProps {
  resource: MentorLearningResource
  onView: (resource: MentorLearningResource) => void
}

export default function ResourceCard({
  resource,
  onView,
}: ResourceCardProps) {
  const tagType =
    resource.type === 'E-book'
      ? 'blue'
      : resource.type === 'Slides'
        ? 'purple'
        : 'teal'

  return (
    <article className="resource-card">
      <div className="resource-card__top">
        <Tag type={tagType}>{resource.type}</Tag>
      </div>

      <div className="resource-card__content">
        <h3>{resource.title}</h3>
        <p>{resource.description}</p>

        <div className="resource-card__module">
          <span>Training module</span>
          <strong>{resource.moduleTitle}</strong>
        </div>

        {resource.sectionTitle && (
          <div className="resource-card__section">
            <span>Section</span>
            <strong>{resource.sectionTitle}</strong>
          </div>
        )}
      </div>

      <div className="resource-card__footer">
        <div className="resource-card__file">
          {resource.fileSize && <strong>{resource.fileSize}</strong>}
          {resource.fileName && <span>{resource.fileName}</span>}
        </div>

        <Button
          kind="tertiary"
          size="sm"
          onClick={() => onView(resource)}
        >
          View details
        </Button>
      </div>
    </article>
  )
}
