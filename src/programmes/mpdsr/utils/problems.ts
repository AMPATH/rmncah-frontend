import { ApiError } from '../api/apiClient';

// What went wrong, in words a user can act on. Used by load notices and save messages,
// so every page explains failures the same way.

export interface Problem {
  title: string;
  detail: string;
}

function unreachable(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 0;
  // fetch itself failing (no network) is a TypeError.
  return error instanceof TypeError || !(error instanceof Error);
}

// Why something failed, as one sentence.
export function reasonOf(error: unknown): string {
  if (unreachable(error)) return "The server can't be reached. Check your connection and try again.";
  if (error instanceof ApiError) {
    if (error.status === 403) return "Your role doesn't allow this.";
    if (error.status >= 500) return 'The server had a problem. Try again in a moment.';
    return error.message;
  }
  return (error as Error).message || 'Try again.';
}

// A heading and detail for a page whose data couldn't be loaded.
export function problemOf(error: unknown): Problem {
  if (unreachable(error)) {
    return { title: "Can't reach the server", detail: 'Check your internet connection and try again.' };
  }
  if (error instanceof ApiError && error.status === 403) {
    return { title: 'Not allowed', detail: "Your role doesn't include this. Ask a system administrator if you need it." };
  }
  if (error instanceof ApiError && error.status === 404) {
    return { title: 'Not found', detail: 'It may have been removed, or it is outside the places you work at.' };
  }
  return { title: "Couldn't load this", detail: reasonOf(error) };
}
