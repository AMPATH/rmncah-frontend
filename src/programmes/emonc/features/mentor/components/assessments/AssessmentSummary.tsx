
import type { MentorMenteeProgress } from '../../services/mentor-mentee-progress.service.ts'

interface AssessmentSummaryProps {
  assessments: MentorMenteeProgress[] | null
}

export default function AssessmentSummary({
  assessments,
}: AssessmentSummaryProps) {
  const totalMentees =
    assessments === null
      ? null
      : new Set(assessments.map((item) => item.menteeId)).size

  const notStarted = assessments?.filter(
    (item) => item.status === 'Not started',
  ).length ?? null

  const inProgress = assessments?.filter(
    (item) => item.status === 'In progress',
  ).length ?? null

  const completed = assessments?.filter(
    (item) => item.status === 'Completed',
  ).length ?? null

  const summaryItems = [
    {
      label: 'Total mentees',
      value: totalMentees ?? '—',
      description: 'Mentees across your assigned cohorts',
    },
    {
      label: 'Not started',
      value: notStarted ?? '—',
      description: 'Progress records not yet started',
    },
    {
      label: 'In progress',
      value: inProgress ?? '—',
      description: 'Progress records currently underway',
    },
    {
      label: 'Completed',
      value: completed ?? '—',
      description: 'Completed learning progress records',
    },
  ]

  return (
    <section
      className="assessment-summary"
      aria-label="Mentee learning progress summary"
    >
      {summaryItems.map((item) => (
        <article
          className="assessment-summary__card"
          key={item.label}
        >
          <span>{item.label}</span>
          <strong>{item.value}</strong>
          <p>{item.description}</p>
        </article>
      ))}
    </section>
  )
}
