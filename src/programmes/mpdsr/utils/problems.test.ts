import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/apiClient';
import { AuthError } from '../../../app/auth/services/authApi';
import { problemOf, reasonOf } from './problems';

describe('problems in plain words', () => {
  it('says the server cannot be reached only when it cannot', () => {
    expect(problemOf(new ApiError(0, 'unreachable')).title).toBe("Can't reach the server");
    expect(problemOf(new TypeError('Failed to fetch')).title).toBe("Can't reach the server");
    expect(problemOf(new ApiError(403, 'nope')).title).toBe('Not allowed');
    // A failure with no reason given is not taken for a lost connection.
    expect(problemOf(undefined).title).toBe("Couldn't load this");
  });

  it('reads the shared requests (sign-in, place lists) the same way', () => {
    expect(problemOf(new AuthError(403, 'Forbidden resource')).title).toBe('Not allowed');
    expect(problemOf(new AuthError(0, 'unreachable')).title).toBe("Can't reach the server");
    expect(reasonOf(new AuthError(403, 'Forbidden resource'))).toBe("Your role doesn't allow this.");
  });

  it('names a missing record and a server fault', () => {
    expect(problemOf(new ApiError(404, 'Case not found')).title).toBe('Not found');
    expect(problemOf(new ApiError(500, 'stack trace')).detail).toBe('The server had a problem. Try again in a moment.');
  });

  it("passes on the backend's reason for a refused save", () => {
    expect(reasonOf(new ApiError(400, 'Reason must be at least 10 characters'))).toBe('Reason must be at least 10 characters');
    expect(reasonOf(new ApiError(403, "You don't have permission to do this."))).toBe("Your role doesn't allow this.");
    expect(reasonOf(new Error('Attach at least one file'))).toBe('Attach at least one file');
    expect(reasonOf(new ApiError(0, 'x'))).toBe("The server can't be reached. Check your connection and try again.");
  });
});
