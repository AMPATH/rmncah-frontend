import type { MentorProgressStatus } from '../types/mentor.types.ts'

export function toPercent(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 && number <= 100 ? number : null
}

export function toProgressStatus(value: unknown): MentorProgressStatus | null {
  switch (String(value ?? '').toUpperCase()) {
    case 'NOT_STARTED':
      return 'Not started'
    case 'IN_PROGRESS':
      return 'In progress'
    case 'COMPLETED':
      return 'Completed'
    default:
      return null
  }
}

export function averageOf(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null)
  if (known.length === 0) return null
  return Math.round(known.reduce((total, value) => total + value, 0) / known.length)
}

export function overallStatus(
  statuses: (MentorProgressStatus | null)[],
): MentorProgressStatus | null {
  if (statuses.length === 0 || statuses.includes(null)) return null
  if (statuses.every((status) => status === 'Completed')) return 'Completed'
  if (statuses.every((status) => status === 'Not started')) return 'Not started'
  return 'In progress'
}
