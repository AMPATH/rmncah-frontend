// The shared status tag is chosen by the backend's name, e.g. "In progress" is IN_PROGRESS.
export function statusKey(status: string | null): string {
  return (status ?? 'NOT_RECORDED').toUpperCase().replaceAll(' ', '_')
}

export function assessmentType(type: string | null): string {
  if (type === 'FINAL_EXAM') return 'Final exam'
  if (type === 'SECTION_QUIZ') return 'Section quiz'
  return 'Assessment'
}

export function menteeAddress(menteeId: string): string {
  return `/emonc/mentor/mentees?mentee=${encodeURIComponent(menteeId)}`
}
