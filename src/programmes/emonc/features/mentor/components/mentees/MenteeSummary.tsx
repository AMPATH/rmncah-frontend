interface MenteeSummaryProps {
  totalMentees: number
  totalCohorts: number
}

export default function MenteeSummary({
  totalMentees,
  totalCohorts,
}: MenteeSummaryProps) {
  const items = [
    { label: 'Assigned mentees', value: totalMentees },
    { label: 'Assigned cohorts', value: totalCohorts },
    { label: 'Competency tracking', value: '—' },
    { label: 'Learning progress', value: '—' },
  ]

  return (
    <section className="mentee-summary" aria-label="Mentee summary">
      {items.map((item) => (
        <article className="mentee-summary__item" key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </article>
      ))}
    </section>
  )
}
