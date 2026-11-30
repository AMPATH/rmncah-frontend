import { useCallback, useEffect, useState } from 'react';
import { AuthError } from '../../auth/services/authApi';

export interface AsyncState<T> {
  data: T;
  loading: boolean;
  error: string;
  reload: () => void;
}

export function messageOf(error: unknown) {
  if (error instanceof AuthError && error.status === 403) return "Your account isn't allowed to do this.";
  return error instanceof AuthError ? error.message : 'Something went wrong. Try again.';
}

// Loads data once, and again on reload(). Keeps the last data while reloading.
export function useAsync<T>(load: () => Promise<T>, initial: T): AsyncState<T> {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError('');
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(messageOf(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // load is passed inline by callers; attempt drives reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { data, loading, error, reload };
}
