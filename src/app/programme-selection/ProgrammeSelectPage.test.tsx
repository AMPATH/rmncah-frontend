// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

vi.mock('../admin/services/platformApi', () => ({ canManageUsers: vi.fn() }));

import ProgrammeSelectPage from './ProgrammeSelectPage';
import { canManageUsers } from '../admin/services/platformApi';
import { AuthContext, type AuthContextValue } from '../auth/context/AuthContext';
import type { AuthRole } from '../auth/services/authApi';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderWelcome(roles: AuthRole[], admin: boolean) {
  vi.mocked(canManageUsers).mockResolvedValue(admin);
  const value: AuthContextValue = {
    state: {
      status: 'signedIn',
      user: {
        id: '1',
        firstName: 'Test',
        lastName: 'User 01',
        email: 'test.user01@mpdsr.test',
        status: 'ACTIVE',
        mustChangePassword: false,
        roles,
      },
    },
    signIn: async () => {},
    signOut: async () => {},
    endSession: () => {},
    retry: () => {},
  };
  const router = createMemoryRouter([
    { path: '/', element: <ProgrammeSelectPage /> },
    { path: '/mpdsr', element: <p>MPDSR overview</p> },
    { path: '/platform/users', element: <p>Users list</p> },
  ]);
  render(
    <AuthContext.Provider value={value}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
}

const headings = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

describe('welcome page', () => {
  it('adds Manage users as the third card for a System Administrator', async () => {
    renderWelcome(
      [
        { code: 'SYSTEM_ADMIN', module: 'PLATFORM' },
        { code: 'FACILITY_CHAIR', module: 'MPDSR' },
        { code: 'MENTOR', module: 'EMONC' },
      ],
      true,
    );
    await screen.findByText('Platform administration');
    expect(headings()).toEqual(['MPDSR', 'EmONC', 'Manage users']);
    expect(screen.getByText('03')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Manage users' })).toBeNull();
  });

  it('numbers the cards in the order shown and shows no Manage users card to others', async () => {
    renderWelcome(
      [
        { code: 'FACILITY_REPORTER', module: 'MPDSR' },
        { code: 'MENTOR', module: 'EMONC' },
      ],
      false,
    );
    await screen.findByText('Emergency Obstetric and Newborn Care');
    expect(headings()).toEqual(['MPDSR', 'EmONC']);
    expect(screen.getByText('02')).toBeTruthy();
    expect(screen.queryByText('Manage users')).toBeNull();
  });

  it('takes someone with only MPDSR straight to MPDSR', async () => {
    renderWelcome([{ code: 'FACILITY_REPORTER', module: 'MPDSR' }], false);
    expect(await screen.findByText('MPDSR overview')).toBeTruthy();
  });

  it('takes an administrator with no programme straight to Manage users', async () => {
    renderWelcome([{ code: 'SYSTEM_ADMIN', module: 'PLATFORM' }], true);
    expect(await screen.findByText('Users list')).toBeTruthy();
  });

  it('stays on the welcome page for someone with no programmes', async () => {
    renderWelcome([], false);
    expect(await screen.findByText('No programmes yet')).toBeTruthy();
  });
});
