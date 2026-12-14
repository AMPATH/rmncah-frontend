
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  changePassword,
  loadCurrentUser,
  login,
  logout,
  refreshAccessToken,
  rolesFrom,
} from './authApi';

const user = {
  id: '1',
  firstName: 'Test',
  lastName: 'Admin',
  email: 'test.admin@mpdsr.test',
  status: 'ACTIVE',
  mustChangePassword: false,
};

const tokens = (n: number) => ({
  accessToken: `a${n}`,
  refreshToken: `r${n}`,
  expiresIn: 900,
});

const emptyAccess = {
  modules: [],
  platform: { roles: [], permissions: [] },
  places: [],
};

const ok = (data: unknown) =>
  new Response(JSON.stringify({ success: true, data }), {
    status: 200,
  });

const fail = (status: number, message: string, details?: string[]) =>
  new Response(JSON.stringify({ success: false, message, details }), {
    status,
  });

function mockFetch(...replies: Response[]) {
  const fetchMock = vi.fn();

  replies.forEach((reply) => {
    fetchMock.mockResolvedValueOnce(reply);
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const authHeader = (fetchMock: ReturnType<typeof vi.fn>, call: number) =>
  (fetchMock.mock.calls[call][1] as RequestInit & { headers: Headers }).headers.get(
    'Authorization',
  );

describe('authApi', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('signs in and keeps both tokens', async () => {
    mockFetch(
      ok({ ...tokens(1), user }),
      ok(emptyAccess),
    );

    expect((await login(user.email, 'password1')).firstName).toBe('Test');
    expect(sessionStorage.getItem('rmncah.accessToken')).toBe('a1');
    expect(sessionStorage.getItem('rmncah.refreshToken')).toBe('r1');
  });

  it('adds the roles the backend says the user holds', async () => {
    const access = {
      modules: ['MPDSR'],
      platform: { roles: [], permissions: ['platform.users.read'] },
      places: [
        {
          roles: [
            {
              code: 'FACILITY_REPORTER',
              name: 'Facility Reporter',
              module: 'MPDSR',
            },
          ],
        },
      ],
    };

    const fetchMock = mockFetch(
      ok({ ...tokens(1), user }),
      ok(access),
    );

    const signedIn = await login(user.email, 'password1');
    expect(signedIn.roles).toEqual([{ code: 'FACILITY_REPORTER', module: 'MPDSR' }]);
    expect(signedIn.platformPermissions).toEqual(['platform.users.read']);

    expect(fetchMock.mock.calls[1][0]).toContain('/auth/me/access');
  });

  it('does not sign in when programme access cannot be verified', async () => {
    mockFetch(
      ok({ ...tokens(1), user }),
      fail(404, 'Cannot GET /api/auth/me/access'),
    );

    await expect(login(user.email, 'password1')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('clears stored tokens when programme access verification fails', async () => {
    mockFetch(
      ok({ ...tokens(1), user }),
      fail(404, 'Cannot GET /api/auth/me/access'),
    );

    await expect(login(user.email, 'password1')).rejects.toMatchObject({
      status: 404,
    });

    expect(sessionStorage.getItem('rmncah.accessToken')).toBeNull();
    expect(sessionStorage.getItem('rmncah.refreshToken')).toBeNull();
  });

  it('collects platform roles and the roles held at every place', () => {
    const roles = rolesFrom({
      platform: {
        roles: [{ code: 'SYSTEM_ADMIN', module: 'PLATFORM' }],
        permissions: [],
      },
      places: [
        { roles: [{ code: 'MENTOR', module: 'EMONC' }] },
        { roles: [{ code: 'CHA', module: 'MPDSR' }] },
      ],
    });

    expect(roles.map((role) => role.code)).toEqual([
      'SYSTEM_ADMIN',
      'MENTOR',
      'CHA',
    ]);
  });

  it('also collects programme roles that are not tied to a place', () => {
    const roles = rolesFrom({
      platform: { roles: [], permissions: [] },
      places: [{ roles: [{ code: 'CHA', module: 'MPDSR' }] }],
      withoutPlace: { roles: [{ code: 'PCN_COORDINATOR', module: 'MPDSR' }] },
    });

    expect(roles.map((role) => role.code)).toEqual(['CHA', 'PCN_COORDINATOR']);
  });

  it('shows the first validation detail from the backend', async () => {
    mockFetch(
      fail(400, 'Validation failed', [
        'password must be longer than or equal to 8 characters',
      ]),
    );

    await expect(login(user.email, 'short')).rejects.toMatchObject({
      status: 400,
      message: 'password must be longer than or equal to 8 characters',
    });
  });

  it('says so when the server cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')),
    );

    await expect(login(user.email, 'password1')).rejects.toMatchObject({
      status: 0,
    });
  });

  it('says the server cannot be reached when the proxy finds no backend', async () => {
    mockFetch(new Response('', { status: 500 }));

    await expect(login(user.email, 'password1')).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining("Can't reach the server"),
    });
  });

  it('keeps the server error message for a real backend error', async () => {
    mockFetch(fail(500, 'Internal server error'));

    await expect(login(user.email, 'password1')).rejects.toMatchObject({
      status: 500,
      message: 'Something went wrong on the server. Try again in a moment.',
    });
  });

  it('renews an expired access token and tries again', async () => {
    sessionStorage.setItem('rmncah.accessToken', 'a1');
    sessionStorage.setItem('rmncah.refreshToken', 'r1');

    const fetchMock = mockFetch(
      fail(401, 'Unauthorized'),
      ok(tokens(2)),
      ok(user),
      ok(emptyAccess),
    );

    expect((await loadCurrentUser())?.id).toBe('1');
    expect(authHeader(fetchMock, 2)).toBe('Bearer a2');
    expect(sessionStorage.getItem('rmncah.refreshToken')).toBe('r2');
  });

  it('treats a refused refresh as no session', async () => {
    sessionStorage.setItem('rmncah.refreshToken', 'old');

    mockFetch(
      fail(401, 'Unauthorized'),
      fail(401, 'Invalid refresh token'),
    );

    expect(await loadCurrentUser()).toBeNull();
    expect(sessionStorage.getItem('rmncah.refreshToken')).toBeNull();
  });

  it('shares one refresh between requests that fail together', async () => {
    sessionStorage.setItem('rmncah.refreshToken', 'r1');

    const fetchMock = mockFetch(ok(tokens(2)));

    const results = await Promise.all([
      refreshAccessToken(),
      refreshAccessToken(),
    ]);

    expect(results).toEqual([true, true]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('signs out locally even when the server cannot be reached', async () => {
    sessionStorage.setItem('rmncah.accessToken', 'a1');
    sessionStorage.setItem('rmncah.refreshToken', 'r1');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    );

    await logout();

    expect(sessionStorage.getItem('rmncah.refreshToken')).toBeNull();
  });

  it('clears the tokens after a password change', async () => {
    sessionStorage.setItem('rmncah.accessToken', 'a1');
    sessionStorage.setItem('rmncah.refreshToken', 'r1');

    mockFetch(ok({ message: 'Password changed' }));

    await changePassword('Old-passw0rd!', 'New-passw0rd!');

    expect(sessionStorage.getItem('rmncah.accessToken')).toBeNull();
  });
});
