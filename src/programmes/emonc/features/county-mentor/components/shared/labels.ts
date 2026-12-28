export function formatLabel(value: string | null | undefined): string {
  if (!value) return 'Not recorded'
  const words = value.toLowerCase().replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not set'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not set'
    : new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

export function personName(person: { firstName?: string; lastName?: string } | null | undefined): string {
  return `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim()
}
