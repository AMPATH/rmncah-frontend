
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from './authSession';
import { serverUnreachable, UNREACHABLE_MESSAGE } from '../utils/serverReach';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

// The rest of the real backend (users, roles, places).
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? '/backend';

// Fired when the session can no longer be renewed.
export const SESSION_ENDED_EVENT = 'rmncah:session-ended';

export function endSessionHere() {
  clearTokens();
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
}

export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'DEACTIVATED';

export type PlaceLevel = 'COUNTY' | 'SUB_COUNTY' | 'FACILITY' | 'COMMUNITY';

export type ProgrammeModule = 'PLATFORM' | 'MPDSR' | 'EMONC';

export interface AuthRole {
  code: string;
  module: ProgrammeModule;
  name?: string;
}

export interface AuthPlace {
  organizationAssignmentId: string;
  level: PlaceLevel;
  place: { id: string; name: string } | null;
  roles: AuthRole[];
  permissions: string[];
}

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: AccountStatus;
  mustChangePassword: boolean;
  sessionId?: string;
  roles?: AuthRole[];
  places?: AuthPlace[];
  platformPermissions?: string[];
}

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

interface MyAccess {
  modules: ProgrammeModule[];
  platform: {
    roles: AuthRole[];
    permissions: string[];
  };
  places: AuthPlace[];
  withoutPlace?: { roles: AuthRole[] };
}

export class AuthError extends Error {
  status: number;
  responseBody?: unknown;

  constructor(
    status: number,
    message: string,
    responseBody?: unknown,
  ) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.responseBody = responseBody;
  }
}

export interface Envelope<T> {
  data: T;
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

type ApiResponse<T> = {
  data?: T;
  meta?: Envelope<T>['meta'];
  message?: string;
  details?: string[];
  incompleteSections?: unknown;
};

async function callFull<T>(
  path: string,
  init: RequestInit = {},
  token?: string | null,
  base = BASE_URL,
): Promise<Envelope<T>> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');

  if (init.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${base}${path}`, { ...init, headers });
  } catch {
    throw new AuthError(0, UNREACHABLE_MESSAGE);
  }

  if (response.status === 204) {
    return { data: undefined as T };
  }

  let body: ApiResponse<T> = {};
  let gotJson = false;

  try {
    body = await response.json();
    gotJson = true;
  } catch {
    // No JSON body.
  }

  if (serverUnreachable(response.status, gotJson)) {
    throw new AuthError(0, UNREACHABLE_MESSAGE);
  }

  if (!response.ok) {
    const message =
      response.status >= 500
        ? 'Something went wrong on the server. Try again in a moment.'
        : body.details?.[0] ??
          body.message ??
          `Request failed (${response.status})`;

    // Preserve the complete response so callers can inspect structured
    // validation information, including incomplete assessment sections.
    throw new AuthError(response.status, message, body);
  }

  return {
    data: body.data as T,
    meta: body.meta,
  };
}

async function call<T>(
  path: string,
  init: RequestInit = {},
  token?: string | null,
): Promise<T> {
  return (await callFull<T>(path, init, token)).data;
}

export function rolesFrom(
  access: Pick<MyAccess, 'platform' | 'withoutPlace'> & {
    places: { roles: AuthRole[] }[];
  },
): AuthRole[] {
  const all = [
    ...access.platform.roles,
    ...access.places.flatMap((place) => place.roles),
    ...(access.withoutPlace?.roles ?? []),
  ];

  return all.map(({ code, module }) => ({ code, module }));
}

async function withRoles(user: AuthUser): Promise<AuthUser> {
  if (user.mustChangePassword) {
    return user;
  }

  const access = await callSignedIn<MyAccess>('/auth/me/access');

  const places = access.places.map((place) => ({
    ...place,
    roles: place.roles.map(({ code, module, name }) => ({
      code,
      module,
      ...(name ? { name } : {}),
    })),
  }));

  return {
    ...user,
    roles: rolesFrom(access),
    places,
    platformPermissions: access.platform.permissions ?? [],
  };
}

export async function login(
  email: string,
  password: string,
): Promise<AuthUser> {
  const result = await call<LoginResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  saveTokens(result.accessToken, result.refreshToken);

  try {
    return await withRoles(result.user);
  } catch (error) {
    clearTokens();
    throw error;
  }
}

let refreshing: Promise<boolean> | null = null;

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

  if (!refreshToken) {
    return false;
  }

  try {
    const tokens = await call<Tokens>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });

    saveTokens(tokens.accessToken, tokens.refreshToken);
    return true;
  } catch (error) {
    if (error instanceof AuthError && error.status === 0) {
      throw error;
    }

    clearTokens();
    return false;
  }
}

async function callSignedIn<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  try {
    return await call<T>(path, init, getAccessToken());
  } catch (error) {
    if (!(error instanceof AuthError) || error.status !== 401) {
      throw error;
    }

    if (!(await refreshAccessToken())) {
      throw error;
    }

    return call<T>(path, init, getAccessToken());
  }
}

export async function backendRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<Envelope<T>> {
  try {
    return await callFull<T>(path, init, getAccessToken(), BACKEND_URL);
  } catch (error) {
    if (!(error instanceof AuthError) || error.status !== 401) {
      throw error;
    }

    if (!(await refreshAccessToken())) {
      endSessionHere();
      throw error;
    }

    return callFull<T>(path, init, getAccessToken(), BACKEND_URL);
  }
}

export async function loadCurrentUser(): Promise<AuthUser | null> {
  if (!getRefreshToken()) {
    return null;
  }

  try {
    const user = await callSignedIn<AuthUser>('/auth/me');
    return await withRoles(user);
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
    // Local sign-out still works when the server cannot be reached.
  } finally {
    clearTokens();
  }
}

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

export async function changePassword(
  currentPassword: string,
  newPassword: string,
) {
  await callSignedIn<{ message: string }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });

  clearTokens();
}

export async function getSessions(): Promise<AuthSession[]> {
  const sessions = await callSignedIn<AuthSession[]>('/auth/sessions');
  const now = Date.now();

  return sessions.filter(
    (session) =>
      session.revokedAt === null &&
      new Date(session.expiresAt).getTime() > now,
  );
}

export async function revokeSession(sessionId: string) {
  await callSignedIn<void>(
    `/auth/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE' },
  );
}

export async function logoutAll() {
  try {
    await callSignedIn<void>('/auth/logout-all', { method: 'POST' });
  } finally {
    clearTokens();
  }
}
