import type { MentorLearningResource } from '../../types/mentor.types'

interface ResourceSummaryProps {
  resources: MentorLearningResource[]
  isIncomplete?: boolean
}

export default function ResourceSummary({
  resources,
  isIncomplete = false,
}: ResourceSummaryProps) {
  const items = [
    {
      label: isIncomplete ? 'Resources loaded' : 'Total resources',
      value: resources.length,
      description: isIncomplete
        ? 'Retrieved materials; results are incomplete'
        : 'Published learning materials',
    },
    {
      label: isIncomplete ? 'E-books loaded' : 'E-books',
      value: resources.filter((item) => item.type === 'E-book').length,
      description: 'Digital reference materials',
    },
    {
      label: isIncomplete ? 'Slides loaded' : 'Slides',
      value: resources.filter((item) => item.type === 'Slides').length,
      description: 'Presentation materials',
    },
    {
      label: isIncomplete ? 'Videos loaded' : 'Videos',
      value: resources.filter((item) => item.type === 'Video').length,
      description: 'Video learning materials',
    },
  ]

  return (
    <section
      className="resource-summary"
      aria-label={isIncomplete ? "Partial resource summary" : "Resource summary"}
    >
      {items.map((item) => (
        <article className="resource-summary__card" key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
          <p>{item.description}</p>
        </article>
      ))}
    </section>
  )
}
