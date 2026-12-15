import { useCallback, useEffect, useState } from 'react';
import { messageOf } from './useAsync';

interface Loaded<T> {
  key: string;
  data?: T;
  error: string;
}

// Loads again whenever the key changes (a new page or filter), and on reload().
// While a new key loads, the last data stays on screen.
export function useKeyedAsync<T>(key: string, load: () => Promise<T>, initial: T) {
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const fullKey = `${key}#${attempt}`;

  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => {
        if (!cancelled) setLoaded({ key: fullKey, data, error: '' });
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoaded((last) => ({ key: fullKey, data: last?.data, error: messageOf(err) }));
      });
    return () => {
      cancelled = true;
    };
    // load is passed inline by callers; the key says when to load again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const current = loaded?.key === fullKey;
  return {
    data: loaded?.data ?? initial,
    loading: !current,
    // Nothing shown yet: the first load.
    firstLoad: loaded === null,
    error: current ? (loaded?.error ?? '') : '',
    reload,
  };
}

// The value, once it has stopped changing for a moment (typing in a search box).
export function useDebounced<T>(value: T, delay = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
