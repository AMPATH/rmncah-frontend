import { useCallback, useEffect, useRef, useState } from 'react';

// Signs the person out of this tab after a spell with no activity. The time of the last activity
// is kept in sessionStorage, so it survives a page refresh but belongs to this tab alone.
export const IDLE_KEY = 'rmncah.lastActivity';

// Minutes from VITE_IDLE_TIMEOUT_MINUTES, 15 when not set. Keep it under the backend's
// 30-minute session window.
function limitFromEnv(): number {
  const minutes = Number(import.meta.env.VITE_IDLE_TIMEOUT_MINUTES);
  return (Number.isFinite(minutes) && minutes > 0 ? minutes : 15) * 60 * 1000;
}
export const IDLE_LIMIT_MS = limitFromEnv();
// The warning shows for the last minute.
export const WARNING_MS = 60 * 1000;

const EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'] as const;
// Moving the mouse fires many events; the time is saved at most this often.
const SAVE_EVERY_MS = 5_000;

function lastActivity(): number {
  try {
    return Number(sessionStorage.getItem(IDLE_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function markActive(now = Date.now()) {
  try {
    sessionStorage.setItem(IDLE_KEY, String(now));
  } catch {
    // Storage is blocked; the timer in this tab still works.
  }
}

export function clearActivity() {
  try {
    sessionStorage.removeItem(IDLE_KEY);
  } catch {
    // Nothing stored.
  }
}

// Whether the last activity in this tab was longer ago than the limit.
export function idleTooLong(limitMs = IDLE_LIMIT_MS, now = Date.now()): boolean {
  const last = lastActivity();
  return last > 0 && now - last >= limitMs;
}

export interface IdleWarning {
  // Seconds left before signing out, while the warning shows; null otherwise.
  secondsLeft: number | null;
  stay: () => void;
}

export function useIdleLogout(enabled: boolean, onIdle: () => void, limitMs = IDLE_LIMIT_MS): IdleWarning {
  // The latest onIdle, so a new function on each render doesn't restart the timer.
  const onIdleRef = useRef(onIdle);
  useEffect(() => {
    onIdleRef.current = onIdle;
  }, [onIdle]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [restart, setRestart] = useState(0);

  const stay = useCallback(() => {
    markActive();
    setSecondsLeft(null);
    setRestart((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    let timer: number | undefined;
    let lastSaved = 0;
    let warning = false;

    const signOut = () => {
      window.clearTimeout(timer);
      clearActivity();
      setSecondsLeft(null);
      onIdleRef.current();
    };

    // Counts from the latest activity: quiet until the last minute, then once a second for the warning.
    const check = () => {
      window.clearTimeout(timer);
      const remaining = limitMs - (Date.now() - lastActivity());
      if (remaining <= 0) {
        signOut();
        return;
      }
      if (remaining <= WARNING_MS) {
        warning = true;
        setSecondsLeft(Math.ceil(remaining / 1000));
        timer = window.setTimeout(check, Math.min(1000, remaining));
      } else {
        timer = window.setTimeout(check, remaining - WARNING_MS);
      }
    };

    // While the warning shows, only "Stay signed in" keeps the session, so a passing mouse doesn't
    // hide the warning without the person seeing it.
    const onActivity = () => {
      if (warning) return;
      const now = Date.now();
      if (now - lastSaved < SAVE_EVERY_MS) return;
      lastSaved = now;
      markActive(now);
    };

    // Timers pause while a laptop sleeps, so coming back to the tab checks straight away.
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };

    // Left idle past the limit (a laptop asleep, or the page reloaded much later).
    if (idleTooLong(limitMs)) {
      signOut();
      return undefined;
    }

    onActivity();
    check();
    EVENTS.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearTimeout(timer);
      EVENTS.forEach((name) => window.removeEventListener(name, onActivity));
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, limitMs, restart]);

  return { secondsLeft: enabled ? secondsLeft : null, stay };
}
