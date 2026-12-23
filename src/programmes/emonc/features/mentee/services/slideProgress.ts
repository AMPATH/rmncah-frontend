// Which slides of a PDF a mentee has opened, kept in this browser. The
// backend only records whether slides are done, so the page count lives here
// and the slides are marked done once every page has been seen.

export interface SlidesViewed {
  seen: number
  total: number
  percent: number
}

interface Stored {
  pages: number[]
  total: number
}

const PREFIX = 'emonc-slides-seen:'

export function slidesProgressKey(progressId: string, materialId: string): string {
  return `${progressId}:${materialId}`
}

function read(key: string): Stored | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    const value = raw ? (JSON.parse(raw) as Stored) : null
    return value && Array.isArray(value.pages) && Number(value.total) > 0 ? value : null
  } catch {
    return null
  }
}

function summary(stored: Stored | null): SlidesViewed {
  if (!stored) return { seen: 0, total: 0, percent: 0 }
  const seen = new Set(stored.pages.filter((page) => page >= 1 && page <= stored.total)).size
  return { seen, total: stored.total, percent: Math.round((seen / stored.total) * 100) }
}

export function slidesViewed(key: string): SlidesViewed {
  return summary(read(key))
}

// Records that a page was shown and returns the new totals.
export function recordSlideSeen(key: string, page: number, total: number): SlidesViewed {
  const stored = read(key) ?? { pages: [], total }
  const next: Stored = { pages: [...new Set([...stored.pages, page])], total }
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(next))
  } catch {
    // Storage can be unavailable (private mode); the count still works for this visit.
  }
  return summary(next)
}
