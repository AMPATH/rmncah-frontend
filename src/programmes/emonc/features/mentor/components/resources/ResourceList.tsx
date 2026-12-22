
import type { MentorLearningResource } from '../../types/mentor.types'
import ResourceCard from './ResourceCard'

interface ResourceListProps {
  resources: MentorLearningResource[]
  onView: (resource: MentorLearningResource) => void
  hasResources?: boolean
  isIncomplete?: boolean
}

export default function ResourceList({
  resources,
  onView,
  hasResources = false,
  isIncomplete = false,
}: ResourceListProps) {
  if (resources.length === 0) {
    return (
      <div className="resource-empty">
        <h3>
          {hasResources
            ? 'No matching learning materials'
            : isIncomplete
              ? 'Learning materials could not be fully checked'
              : 'No learning materials available'}
        </h3>

        <p>
          {hasResources
            ? 'Try changing your search term or selected filters.'
            : isIncomplete
              ? 'Some assigned modules could not be checked. Retry loading resources to confirm whether additional materials are available.'
              : 'There are currently no active learning materials assigned to your training modules.'}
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
