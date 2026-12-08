import type { MentorLearningResource } from '../../types/mentor.types'
import ResourceCard from './ResourceCard'

interface ResourceListProps {
  resources: MentorLearningResource[]
  onView: (resource: MentorLearningResource) => void
}

export default function ResourceList({
  resources,
  onView,
}: ResourceListProps) {
  if (resources.length === 0) {
    return (
      <div className="resource-empty">
        <h3>No published learning materials found</h3>
        <p>
          There are no materials matching the selected filters in the
          published curriculum.
        </p>
      </div>
    )
  }

  return (
    <div className="resource-list">
      {resources.map((resource) => (
        <ResourceCard
          key={resource.id}
          resource={resource}
          onView={onView}
        />
      ))}
    </div>
  )
}
