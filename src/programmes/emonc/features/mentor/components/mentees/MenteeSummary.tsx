import { Tile } from '@carbon/react'

import type { MentorAssignedMentee } from '../../types/mentor.types'

interface MenteeSummaryProps {
  mentees: MentorAssignedMentee[]
  totalCohorts: number
}

export default function MenteeSummary({ mentees, totalCohorts }: MenteeSummaryProps) {
  // Counts would be too low if some progress did not load, so show none.
  const complete = mentees.every((mentee) => mentee.progressAvailable)
  const count = (status: MentorAssignedMentee['status']) =>
    complete ? mentees.filter((mentee) => mentee.status === status).length : '—'

  const items = [
    { label: 'Assigned mentees', value: mentees.length },
    { label: 'Assigned cohorts', value: totalCohorts },
    { label: 'Not started', value: count('Not started') },
    { label: 'In progress', value: count('In progress') },
    { label: 'Completed all modules', value: count('Completed') },
  ]

  return (
    <section className="mentee-summary" aria-label="Mentee summary">
      {items.map((item) => (
        <Tile className="mentee-summary__item" key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </Tile>
      ))}
    </section>
  )
}
