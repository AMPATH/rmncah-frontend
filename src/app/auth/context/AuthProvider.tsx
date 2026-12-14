import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal } from '@carbon/react';
import { AuthError, SESSION_ENDED_EVENT, loadCurrentUser, login, logout } from '../services/authApi';
import { clearTabSession, getRefreshToken } from '../services/authSession';
import { idleTooLong, markActive, useIdleLogout } from '../hooks/useIdleLogout';
import { AuthContext, type AuthState } from './AuthContext';

const SESSION_ENDED_NOTICE = 'Your session has ended. Sign in again to continue where you were.';
export const IDLE_NOTICE = 'You were signed out due to inactivity.';
// How often, at most, the session is checked again when the user comes back to the tab.
const RECHECK_AFTER_MS = 60_000;

// The one way a tab signs out, whatever the reason (the Log out button, inactivity, or a session the
// server ended): tell the server (best effort; the token may already be expired), then clear
// everything this tab kept for the person (tokens, last activity, working place).
async function endTabSession(tellServer: boolean) {
  if (tellServer) await logout();
  clearTabSession();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'checking' });
  const [attempt, setAttempt] = useState(0);
  const lastCheck = useRef(0);

  // On page load, picks up this tab's session instead of asking to sign in again.
  useEffect(() => {
    let cancelled = false;
    // Idle longer than the limit (a laptop asleep, or the page reloaded much later): sign out first.
    if (getRefreshToken() && idleTooLong()) {
      void endTabSession(true).then(() => {
        if (!cancelled) setState({ status: 'signedOut', notice: IDLE_NOTICE, keepPlace: true });
      });
      return () => {
        cancelled = true;
      };
    }
    loadCurrentUser()
      .then((user) => {
        lastCheck.current = Date.now();
        if (!cancelled) setState(user ? { status: 'signedIn', user } : { status: 'signedOut' });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof AuthError ? error.message : 'Something went wrong.';
        setState({ status: 'unreachable', message });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // A request found the session over (the token couldn't be renewed, signed out elsewhere, account
  // deactivated). The tokens are already gone; the rest of the tab's state goes too.
  useEffect(() => {
    function onEnded() {
      void endTabSession(false);
      setState((current) =>
        current.status === 'signedIn' ? { status: 'signedOut', notice: SESSION_ENDED_NOTICE, keepPlace: true } : current,
      );
    }
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
  }, []);

  // When the user comes back to the tab, checks the session is still alive,
  // so a page left open overnight doesn't look signed in when it isn't.
  const signedIn = state.status === 'signedIn';
  useEffect(() => {
    if (!signedIn) return;
    function onVisible() {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck.current < RECHECK_AFTER_MS) return;
      lastCheck.current = Date.now();
      loadCurrentUser()
        .then((user) => {
          setState((current) => {
            if (current.status !== 'signedIn') return current;
            return user ? { status: 'signedIn', user } : { status: 'signedOut', notice: SESSION_ENDED_NOTICE, keepPlace: true };
          });
        })
        .catch(() => {
          // Server unreachable: keep working; the next request will show the error.
        });
    }
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [signedIn]);

  const signIn = useCallback(async (email: string, password: string) => {
    // A new person in this tab starts clean.
    clearTabSession();
    const user = await login(email, password);
    lastCheck.current = Date.now();
    markActive();
    setState({ status: 'signedIn', user });
  }, []);

  const signOut = useCallback(async (notice?: string) => {
    await endTabSession(true);
    setState({ status: 'signedOut', notice });
  }, []);

  const endSession = useCallback((notice: string) => {
    void endTabSession(false);
    setState({ status: 'signedOut', notice });
  }, []);

  const retry = useCallback(() => {
    setState({ status: 'checking' });
    setAttempt((n) => n + 1);
  }, []);

  // Signs out after the idle limit with no mouse, keyboard, scroll or touch activity in this tab,
  // with a warning for the last minute, and brings the person back to the same page after signing in.
  const signOutIdle = useCallback(() => {
    void endTabSession(true).then(() => setState({ status: 'signedOut', notice: IDLE_NOTICE, keepPlace: true }));
  }, []);
  const idle = useIdleLogout(signedIn, signOutIdle);

  const value = useMemo(() => ({ state, signIn, signOut, endSession, retry }), [state, signIn, signOut, endSession, retry]);

  return (
    <AuthContext.Provider value={value}>
      {children}
      {idle.secondsLeft !== null && (
        <Modal
          open
          size="xs"
          modalHeading="Are you still there?"
          primaryButtonText="Stay signed in"
          secondaryButtonText="Sign out now"
          onRequestSubmit={idle.stay}
          onRequestClose={idle.stay}
          onSecondarySubmit={signOutIdle}
        >
          <p>
            You will be signed out in {idle.secondsLeft} {idle.secondsLeft === 1 ? 'second' : 'seconds'} because
            nothing has happened for a while.
          </p>
        </Modal>
      )}
    </AuthContext.Provider>
  );
}
