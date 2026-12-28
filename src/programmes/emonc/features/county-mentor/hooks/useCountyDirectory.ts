import { useEffect, useState } from 'react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'
import { getCountyDirectory } from '../services/county-directory.api'
import type { CountyDirectory } from '../services/county-directory.api'
import { findCountyAssignmentId, findCountyId } from '../services/mentor-account.api'

interface Loaded {
  key: string
  directory: CountyDirectory | null
  error: string
}

// Loads the county's mentors, mentees and cohorts for the signed-in County Mentor.
export function useCountyDirectory() {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const userId = user?.id ?? ''
  const assignmentId = findCountyAssignmentId(user)
  const countyId = findCountyId(user)

  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  const requestKey = `${assignmentId}:${reloadKey}`

  useEffect(() => {
    if (!assignmentId || !countyId) return
    let cancelled = false

    getCountyDirectory(assignmentId, countyId, userId)
      .then((directory) => {
        if (!cancelled) setLoaded({ key: requestKey, directory, error: '' })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : 'Please try again.'
        // Keep what is already on the page when only a refresh failed.
        setLoaded((previous) => ({ key: requestKey, directory: previous?.directory ?? null, error: message }))
      })

    return () => {
      cancelled = true
    }
  }, [assignmentId, countyId, userId, requestKey])

  return {
    assignmentId,
    directory: loaded?.directory ?? null,
    error: loaded?.error ?? '',
    loading: Boolean(assignmentId) && loaded?.key !== requestKey,
    reload: () => setReloadKey((key) => key + 1),
  }
}
