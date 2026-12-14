// Keeps the sign-in tokens for this tab only (sessionStorage): a refresh stays signed in, but a new
// tab, or the browser closed and opened again, asks to sign in. Each tab has its own session, so the
// backend's one-use refresh tokens are never sent twice from two tabs.
const ACCESS_KEY = 'rmncah.accessToken';
const REFRESH_KEY = 'rmncah.refreshToken';

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getAccessToken() {
  return read(ACCESS_KEY);
}

export function getRefreshToken() {
  return read(REFRESH_KEY);
}

export function saveTokens(accessToken: string, refreshToken: string) {
  try {
    sessionStorage.setItem(ACCESS_KEY, accessToken);
    sessionStorage.setItem(REFRESH_KEY, refreshToken);
  } catch {
    // Storage is blocked (e.g. private browsing settings); nothing is saved.
  }
}

export function clearTokens() {
  try {
    sessionStorage.removeItem(ACCESS_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
  } catch {
    // Nothing stored.
  }
}

// Everything this tab kept for the person signed in (tokens, last activity, working place), cleared
// on sign-out so the next person in the tab starts clean.
export function clearTabSession() {
  try {
    sessionStorage.clear();
  } catch {
    // Nothing stored.
  }
}
