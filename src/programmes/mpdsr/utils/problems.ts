import { ApiError } from '../api/apiClient';
import { AuthError } from '../../../app/auth/services/authApi';

// What went wrong, in words a user can act on. Used by load notices and save messages,
// so every page explains failures the same way.

export interface Problem {
  title: string;
  detail: string;
}

// The HTTP status of a failed request, from MPDSR's own calls or the shared ones (sign-in, places).
function statusOf(error: unknown): number | undefined {
  return error instanceof ApiError || error instanceof AuthError ? error.status : undefined;
}

// Only when no answer came back at all: status 0, or fetch itself failing (a TypeError).
function unreachable(error: unknown): boolean {
  return statusOf(error) === 0 || error instanceof TypeError;
}

// Why something failed, as one sentence.
export function reasonOf(error: unknown): string {
  if (unreachable(error)) return "The server can't be reached. Check your connection and try again.";
  const status = statusOf(error);
  if (status === 403) return "Your role doesn't allow this.";
  if (status !== undefined && status >= 500) return 'The server had a problem. Try again in a moment.';
  return (error instanceof Error && error.message) || 'Try again.';
}

// A heading and detail for a page whose data couldn't be loaded.
export function problemOf(error: unknown): Problem {
  if (unreachable(error)) {
    return { title: "Can't reach the server", detail: 'Check your internet connection and try again.' };
  }
  if (statusOf(error) === 403) {
    return { title: 'Not allowed', detail: "Your role doesn't include this. Ask a system administrator if you need it." };
  }
  if (statusOf(error) === 404) {
    return { title: 'Not found', detail: 'It may have been removed, or it is outside the places you work at.' };
  }
  return { title: "Couldn't load this", detail: reasonOf(error) };
}
