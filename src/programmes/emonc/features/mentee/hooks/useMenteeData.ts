import { useCallback, useEffect, useRef, useState } from 'react'

// Loads one piece of mentee data from the backend, with loading and error
// states. reload() loads it again and resolves once the new data is shown.
export function useMenteeData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadCount, setReloadCount] = useState(0)
  const waiting = useRef<(() => void)[]>([])

  // Keep the latest loader without loading again on every render.
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let ignore = false

    loadRef
      .current()
      .then((result) => {
        if (!ignore) {
          setData(result)
          setError(null)
        }
      })
      .catch((reason: unknown) => {
        if (!ignore) {
          setError(reason instanceof Error && reason.message ? reason.message : 'This page could not be loaded.')
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false)
          waiting.current.splice(0).forEach((resolve) => resolve())
        }
      })

    // An answer for an earlier load is ignored.
    return () => {
      ignore = true
    }
  }, [reloadCount])

  const reload = useCallback(
    () =>
      new Promise<void>((resolve) => {
        waiting.current.push(resolve)
        setLoading(true)
        setError(null)
        setReloadCount((count) => count + 1)
      }),
    [],
  )

  return { data, loading, error, reload }
}
