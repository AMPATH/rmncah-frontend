import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'
import { findMentorAssignmentId } from '../services/mentor-cohort.service'

interface Loaded<Data> {
  key: string
  data: Data | null
  error: string
}

// Loads the data of a page for the signed-in Mentor. `load` must be defined outside the component.
export function useMentorData<Data>(load: (assignmentId: string) => Promise<Data>) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const assignmentId = findMentorAssignmentId(user)
  const permissions = user?.places?.find((place) => place.organizationAssignmentId === assignmentId)?.permissions ?? []

  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState<Loaded<Data> | null>(null)
  const reload = useCallback(() => setReloadKey((key) => key + 1), [])
  const requestKey = `${assignmentId}:${reloadKey}`

  useEffect(() => {
    if (!assignmentId) return
    let cancelled = false

    load(assignmentId)
      .then((data) => {
        if (!cancelled) setLoaded({ key: requestKey, data, error: '' })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : 'Please try again.'
        // Keep what is already on the page when only a refresh failed.
        setLoaded((previous) => ({ key: requestKey, data: previous?.data ?? null, error: message }))
      })

    return () => {
      cancelled = true
    }
  }, [assignmentId, load, requestKey])

  return {
    assignmentId,
    permissions,
    data: loaded?.data ?? null,
    error: loaded?.error ?? '',
    loading: Boolean(assignmentId) && loaded?.key !== requestKey,
    reload,
  }
}
