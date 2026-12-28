import type { SessionStatus, TrainingSession, TrainingType } from '../../services/mentor-cohort-manage.service.ts'
import { formatDate } from '../../../county-mentor/components/shared/labels'

export const SESSION_TYPES: Record<TrainingType, string> = {
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  COMBINED: 'Theory and practical',
}

// What the mentor can do to a session. A completed or cancelled session cannot be changed again.
export const SESSION_ACTIONS: { to: SessionStatus; label: string; final?: boolean }[] = [
  { to: 'IN_PROGRESS', label: 'Start session' },
  { to: 'PLANNED', label: 'Set back to planned' },
  { to: 'POSTPONED', label: 'Postpone' },
  { to: 'COMPLETED', label: 'Mark as completed', final: true },
  { to: 'CANCELLED', label: 'Cancel session', final: true },
]

export function sessionWhen(session: TrainingSession): string {
  const start = `${formatDate(session.startDate)}, ${session.startTime}`
  return session.endDate === session.startDate
    ? `${start}–${session.endTime}`
    : `${start} to ${formatDate(session.endDate)}, ${session.endTime}`
}
