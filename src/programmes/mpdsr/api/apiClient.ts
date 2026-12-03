import { getAccessToken } from '../../../app/auth/services/authSession';
import { endSessionHere, refreshAccessToken } from '../../../app/auth/services/authApi';
import { serverUnreachable, UNREACHABLE_MESSAGE } from '../../../app/auth/utils/serverReach';
import { getWorkingPlaceId } from './workingPlace';

// The backend, under its own prefix (the dev server sends /backend to it as /api).
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? '/backend';

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type QueryValue = string | number | boolean | undefined | null;

function toQueryString(params?: Record<string, QueryValue>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, String(value));
    }
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

async function request<T>(path: string, init: RequestInit = {}, isRetry = false, base = BACKEND_URL): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');

  // The token from the shared sign-in (src/app/auth).
  const token = getAccessToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  // Tells the backend which place the person is working at.
  const workingPlaceId = getWorkingPlaceId();
  if (workingPlaceId) {
    headers.set('x-organization-assignment-id', workingPlaceId);
  }

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, UNREACHABLE_MESSAGE);
  }

  // The access token lasts 15 minutes: renew it once and repeat the request.
  // If it can't be renewed, the session is over and the app sends the user to sign in.
  if (response.status === 401) {
    let renewed = false;
    if (!isRetry) {
      try {
        renewed = await refreshAccessToken();
      } catch {
        throw new ApiError(0, UNREACHABLE_MESSAGE);
      }
    }
    if (renewed) return request<T>(path, init, true, base);
    endSessionHere();
    throw new ApiError(401, 'Your session has ended. Sign in again to continue.');
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let fieldErrors: Record<string, string> = {};
    let gotJson = false;
    try {
      const body = await response.json();
      gotJson = true;
      message = body.message ?? message;
      fieldErrors = body.fieldErrors ?? {};
    } catch {
      // No JSON body: keep the default message.
    }
    if (serverUnreachable(response.status, gotJson)) {
      throw new ApiError(0, UNREACHABLE_MESSAGE);
    }
    if (response.status === 403) {
      message = "You don't have permission to do this.";
    }
    throw new ApiError(response.status, message, fieldErrors);
  }

  
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function requestBackend<T>(path: string, init: RequestInit = {}, params?: Record<string, QueryValue>): Promise<T> {
  return request<T>(`${path}${toQueryString(params)}`, init);
}
