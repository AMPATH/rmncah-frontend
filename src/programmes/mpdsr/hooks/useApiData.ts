import { useEffect, useRef, useState } from 'react';

// Loads data, and loads it again on reload() or when a value in reloadWhen changes.
export function useApiData<T>(
  load: () => Promise<T>,
  initialData: T,
  reloadWhen: unknown[] = []
) {
  const [data, setData] = useState<T>(initialData);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // Why the last load failed, for the notice; null after a good load.
  const [error, setError] = useState<unknown>(null);
  const [reloadCount, setReloadCount] = useState(0);

  // Callers pass load inline, so keep the latest one without reloading on every render.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  // Count changes to reloadWhen, so the effect below has a fixed list of dependencies.
  const [lastWhen, setLastWhen] = useState(reloadWhen);
  const [whenChanges, setWhenChanges] = useState(0);
  if (reloadWhen.length !== lastWhen.length || reloadWhen.some((value, index) => !Object.is(value, lastWhen[index]))) {
    setLastWhen(reloadWhen);
    setWhenChanges((count) => count + 1);
  }

  useEffect(() => {
    let ignore = false;

    loadRef.current()
      .then((result) => {
        if (!ignore) {
          setData(result);
          setFailed(false);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (!ignore) {
          setFailed(true);
          setError(reason);
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [reloadCount, whenChanges]);

  function reload() {
    setReloadCount((count) => count + 1);
  }

  return { data, loading, failed, error, reload };
}
