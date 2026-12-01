import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from './authSession';
import { serverUnreachable, UNREACHABLE_MESSAGE } from '../utils/serverReach';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

// The rest of the real backend (users, roles, places). While MPDSR still reads its own /api/users
// and other lists from db.json, these go through their own prefix; the dev server sends /backend
// to the backend's /api.
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? '/backend';

// Fired when the session can no longer be renewed, so the app sends the user to sign in.
export const SESSION_ENDED_EVENT = 'rmncah:session-ended';

export function endSessionHere() {
  clearTokens();
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
}

export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'DEACTIVATED';

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: AccountStatus;
  mustChangePassword: boolean;
  // Sent by /auth/me (not by login): which session this browser is using.
  sessionId?: string;
  // The user's roles, from GET /auth/me/access. Left out when the backend doesn't offer that
  // yet; the welcome page then shows every programme.
  roles?: AuthRole[];
  // The places the user works at, each with the roles held there. Same source as roles.
  places?: AuthPlace[];
}

export type PlaceLevel = 'COUNTY' | 'SUB_COUNTY' | 'FACILITY' | 'COMMUNITY';

export interface AuthPlace {
  // Sent as x-organization-assignment-id so the backend knows where the user is working.
  organizationAssignmentId: string;
  level: PlaceLevel;
  place: { id: string; name: string } | null;
  roles: AuthRole[];
  permissions: string[];
}

export type ProgrammeModule = 'PLATFORM' | 'MPDSR' | 'EMONC';

export interface AuthRole {
  code: string;
  module: ProgrammeModule;
}

// One place the account is signed in, from GET /auth/sessions.
export interface AuthSession {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
  revokedAt: string | null;
}

interface Tokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

interface LoginResult extends Tokens {
  user: AuthUser;
}

export class AuthError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}

// The backend wraps every reply as { success, data, meta? }; meta is on paged lists.
export interface Envelope<T> {
  data: T;
  meta?: { total: number; page: number; limit: number; totalPages: number };
}

// Calls the backend and returns its whole { success, data, meta } reply.
async function callFull<T>(path: string, init: RequestInit = {}, token?: string | null, base = BASE_URL): Promise<Envelope<T>> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, { ...init, headers });
  } catch {
    throw new AuthError(0, UNREACHABLE_MESSAGE);
  }

  if (response.status === 204) return { data: undefined as T };

  let body: { data?: T; meta?: Envelope<T>['meta']; message?: string; details?: string[] } = {};
  let gotJson = false;
  try {
    body = await response.json();
    gotJson = true;
  } catch {
    // No JSON body.
  }

  // Status 0, like a failed fetch, so callers keep the session and offer to try again.
  if (serverUnreachable(response.status, gotJson)) throw new AuthError(0, UNREACHABLE_MESSAGE);

  if (!response.ok) {
    const message =
      response.status >= 500
        ? 'Something went wrong on the server. Try again in a moment.'
        : body.details?.[0] ?? body.message ?? `Request failed (${response.status})`;
    throw new AuthError(response.status, message);
  }
  return { data: body.data as T, meta: body.meta };
}

// Calls the backend and returns the "data" part of its reply.
async function call<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  return (await callFull<T>(path, init, token)).data;
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const result = await call<LoginResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  saveTokens(result.accessToken, result.refreshToken);
  return withRoles(result.user);
}

// What GET /auth/me/access sends: platform roles, and the roles held at each place.
interface MyAccess {
  platform: { roles: AuthRole[] };
  places: AuthPlace[];
}

export function rolesFrom(access: Pick<MyAccess, 'platform'> & { places: { roles: AuthRole[] }[] }): AuthRole[] {
  const all = [...access.platform.roles, ...access.places.flatMap((place) => place.roles)];
  return all.map(({ code, module }) => ({ code, module }));
}

// Adds the user's roles. If the backend can't say (an older backend without /auth/me/access),
// the roles stay unknown and every programme is offered; the backend still checks each request.
async function withRoles(user: AuthUser): Promise<AuthUser> {
  // A new account must choose its own password and sign in again before it goes anywhere.
  if (user.mustChangePassword) return user;
  try {
    const access = await callSignedIn<MyAccess>('/auth/me/access');
    const places = access.places.map((place) => ({
      ...place,
      roles: place.roles.map(({ code, module }) => ({ code, module })),
    }));
    return { ...user, roles: rolesFrom(access), places };
  } catch {
    return user;
  }
}

let refreshing: Promise<boolean> | null = null;

// Swaps the refresh token for new tokens. Returns false when the session has ended
// (no refresh token, or the backend refused it). Throws when the server can't be reached.
// Requests that fail together share one refresh, because each refresh token works only once.
export function refreshAccessToken(): Promise<boolean> {
  if (!refreshing) {
    refreshing = doRefresh().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function doRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  try {
    const tokens = await call<Tokens>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
    saveTokens(tokens.accessToken, tokens.refreshToken);
    return true;
  } catch (error) {
    if (error instanceof AuthError && error.status === 0) throw error;
    clearTokens();
    return false;
  }
}

// The access token lasts 15 minutes; on a 401 this refreshes once and tries again.
async function callSignedIn<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await call<T>(path, init, getAccessToken());
  } catch (error) {
    if (!(error instanceof AuthError) || error.status !== 401) throw error;
    if (!(await refreshAccessToken())) throw error;
    return call<T>(path, init, getAccessToken());
  }
}

// For other parts of the app (such as platform administration) that call the backend as the
// signed-in user. Renews the token once on a 401; if it can't, the session ends and the app
// sends the user to sign in.
export async function backendRequest<T>(path: string, init: RequestInit = {}): Promise<Envelope<T>> {
  try {
    return await callFull<T>(path, init, getAccessToken(), BACKEND_URL);
  } catch (error) {
    if (!(error instanceof AuthError) || error.status !== 401) throw error;
    if (!(await refreshAccessToken())) {
      endSessionHere();
      throw error;
    }
    return callFull<T>(path, init, getAccessToken(), BACKEND_URL);
  }
}

// Returns the signed-in user, or null when there is no session.
export async function loadCurrentUser(): Promise<AuthUser | null> {
  if (!getRefreshToken()) return null;
  try {
    return await withRoles(await callSignedIn<AuthUser>('/auth/me'));
  } catch (error) {
    if (error instanceof AuthError && error.status === 401) {
      clearTokens();
      return null;
    }
    throw error;
  }
}

export async function logout() {
  try {
    await callSignedIn<void>('/auth/logout', { method: 'POST' });
  } catch {
    // Signing out locally still works when the server can't be reached.
  } finally {
    clearTokens();
  }
}

// The backend replies the same way whether or not the email has an account.
export async function requestPasswordReset(email: string) {
  await call<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(token: string, newPassword: string) {
  await call<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  });
}

export async function acceptInvitation(token: string, password: string) {
  await call<{ message: string }>('/auth/accept-invitation', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}

// The backend ends every session after a password change, so the user signs in again.
export async function changePassword(currentPassword: string, newPassword: string) {
  await callSignedIn<{ message: string }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  clearTokens();
}

// Sessions that are still signed in, newest first.
export async function getSessions(): Promise<AuthSession[]> {
  const sessions = await callSignedIn<AuthSession[]>('/auth/sessions');
  const now = Date.now();
  return sessions.filter((session) => session.revokedAt === null && new Date(session.expiresAt).getTime() > now);
}

// Signs out one other device.
export async function revokeSession(sessionId: string) {
  await callSignedIn<void>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
}

// Signs out every device, this one included.
export async function logoutAll() {
  try {
    await callSignedIn<void>('/auth/logout-all', { method: 'POST' });
  } finally {
    clearTokens();
  }
}
