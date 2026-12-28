export function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Please try again.'
}

// A completed or cancelled cohort can no longer be changed.
export function isOpen(status: string): boolean {
  return ['DRAFT', 'ACTIVE'].includes(status.toUpperCase())
}

export function hasPassedEnd(cohort: { status: string; endDate: string | null }): boolean {
  return cohort.status.toUpperCase() === 'ACTIVE' && Boolean(cohort.endDate) && cohort.endDate!.slice(0, 10) < today()
}
