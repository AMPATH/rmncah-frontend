import type { ReactNode } from 'react'
import { Document, Play, PresentationFile } from '@carbon/icons-react'

import type {
  AssessmentStatus,
  MaterialType,
  MenteeCohort,
  MenteeSession,
  ModuleStatus,
} from '../../services/mentee.service.ts'
import type { SupportRequest } from '../../services/support.service.ts'

export type Tone = 'blue' | 'gray' | 'green' | 'amber' | 'red'

export const moduleTone: Record<ModuleStatus, Tone> = {
  'Not started': 'gray',
  'In progress': 'blue',
  Completed: 'green',
}

export const cohortTone: Record<MenteeCohort['status'], Tone> = {
  Active: 'green',
  Paused: 'amber',
  Completed: 'blue',
  Transferred: 'gray',
  Removed: 'gray',
}

export const supportTone: Record<SupportRequest['stage'], Tone> = {
  waiting: 'gray',
  open: 'amber',
  done: 'green',
}

export const assessmentTone: Record<AssessmentStatus, Tone> = {
  'Not started': 'gray',
  'In progress': 'blue',
  Passed: 'green',
  'Not passed': 'red',
}

// "Mon 21 Dec, 09:00 – 13:00", across days when it runs longer.
export function formatSessionTime(session: Pick<MenteeSession, 'startDate' | 'startTime' | 'endDate' | 'endTime'>): string {
  const day = (date: string) =>
    new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
  const start = `${day(session.startDate)}${session.startTime ? `, ${session.startTime}` : ''}`
  if (session.endDate && session.endDate.slice(0, 10) !== session.startDate.slice(0, 10)) {
    return `${start} – ${day(session.endDate)}${session.endTime ? `, ${session.endTime}` : ''}`
  }
  return session.endTime ? `${start} – ${session.endTime}` : start
}

export const materialIcon: Record<MaterialType, ReactNode> = {
  Video: <Play size={16} />,
  Slides: <PresentationFile size={16} />,
  'E-book': <Document size={16} />,
}

export function formatDate(date: string | null, style: 'long' | 'short' = 'long'): string {
  if (!date) return 'Not recorded'
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return date
  return parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    year: 'numeric',
  })
}
