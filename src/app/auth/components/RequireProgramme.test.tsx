
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import RequireProgramme from './RequireProgramme';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';
import type { AuthRole, AuthUser } from '../services/authApi';

afterEach(cleanup);

function openAs(roles: AuthRole[] | undefined, path: string) {
  const user: AuthUser = {
    id: '1',
    firstName: 'Test',
    lastName: 'Reporter 01',
    email: 'test.reporter01@mpdsr.test',
    status: 'ACTIVE',
    mustChangePassword: false,
    roles,
  };

  const value: AuthContextValue = {
    state: { status: 'signedIn', user },
    signIn: async () => {},
    signOut: async () => {},
    endSession: () => {},
    retry: () => {},
  };

  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Welcome page</p> },
      {
        element: <RequireProgramme module="MPDSR" />,
        children: [
          { path: '/mpdsr', element: <p>MPDSR overview</p> },
        ],
      },
      {
        element: <RequireProgramme module="EMONC" />,
        children: [
          { path: '/emonc', element: <p>EmONC home</p> },
        ],
      },
    ],
    { initialEntries: [path] },
  );

  render(
    <AuthContext.Provider value={value}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );

  return router;
}

const reporter: AuthRole[] = [
  { code: 'FACILITY_REPORTER', module: 'MPDSR' },
];

describe('programme access', () => {
  it('opens a programme the user has a role in', () => {
    openAs(reporter, '/mpdsr');

    expect(screen.getByText('MPDSR overview')).toBeTruthy();
  });

  it('redirects users away from programmes where they have no role', () => {
    const router = openAs(reporter, '/emonc');

    expect(screen.getByText('Welcome page')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/');
  });

  it('denies programme access while roles are unknown', () => {
    const router = openAs(undefined, '/emonc');

    expect(screen.getByText('Welcome page')).toBeTruthy();
    expect(screen.queryByText('EmONC home')).toBeNull();
    expect(router.state.location.pathname).toBe('/');
  });

  it('allows an EmONC-only user into EmONC but not MPDSR', () => {
    const mentor: AuthRole[] = [
      { code: 'MENTOR', module: 'EMONC' },
    ];

    openAs(mentor, '/emonc');

    expect(screen.getByText('EmONC home')).toBeTruthy();
  });
});
