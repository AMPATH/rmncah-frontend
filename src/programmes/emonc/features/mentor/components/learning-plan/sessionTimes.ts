import type { MentorApiLearningPlanSession } from '../../types/mentor.types'

const isOpen = (session: MentorApiLearningPlanSession) => ['Planned', 'In Progress'].includes(session.status)

const endsAt = (session: MentorApiLearningPlanSession) => new Date(`${session.endDate}T${session.endTime}`).getTime()

// Still marked as planned or in progress after it should have ended.
export function isLate(session: MentorApiLearningPlanSession): boolean {
  return isOpen(session) && endsAt(session) < Date.now()
}

export function isComing(session: MentorApiLearningPlanSession): boolean {
  return isOpen(session) && endsAt(session) >= Date.now()
}

// Open sessions first, the earliest on top; then the others, the latest on top.
export function byDate(a: MentorApiLearningPlanSession, b: MentorApiLearningPlanSession): number {
  if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1
  return isOpen(a) ? endsAt(a) - endsAt(b) : endsAt(b) - endsAt(a)
}
