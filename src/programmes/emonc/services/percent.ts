// Percentages shown in EmONC never go below 0 or above 100, even if a report
// sends a larger number.

export function clampPercent(value: unknown): number {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.min(100, Math.max(0, number))
}

// Caps every field whose name ends in "percentage" (for example
// averageProgressPercentage), at any depth of a report response.
export function capPercentages<T>(data: T): T {
  if (Array.isArray(data)) return data.map((item) => capPercentages(item)) as T
  if (!data || typeof data !== 'object') return data
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const isPercent = /percentage$/i.test(key) && value !== null && value !== '' && Number.isFinite(Number(value))
    result[key] = isPercent ? clampPercent(value) : capPercentages(value)
  }
  return result as T
}
