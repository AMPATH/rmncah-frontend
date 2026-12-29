import { useEffect, useState } from 'react'

import { getCohortSubmissions } from '../services/cohort-submission.service.ts'
import type { CohortSubmission } from '../services/cohort-submission.service.ts'

interface Loaded {
  // null when the backend does not have submissions yet.
  items: CohortSubmission[] | null
  error: string
}

// Loads cohort submissions: the Mentor's own, or those of the whole county.
export function useCohortSubmissions(list: 'mine' | 'county', assignmentId: string | null) {
  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    if (!assignmentId) return
    let cancelled = false

    getCohortSubmissions(list, assignmentId)
      .then((items) => {
        if (!cancelled) setLoaded({ items, error: '' })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : 'Please try again.'
        setLoaded((previous) => ({ items: previous?.items ?? [], error: message }))
      })

    return () => {
      cancelled = true
    }
  }, [list, assignmentId, reloadKey])

  return {
    items: loaded?.items ?? null,
    error: loaded?.error ?? '',
    reload: () => setReloadKey((key) => key + 1),
  }
}
