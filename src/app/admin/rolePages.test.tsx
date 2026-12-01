// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AuthContext, type AuthContextValue } from '../auth/context/AuthContext';
import type { BackendPermission, BackendRole } from './services/platformApi';

vi.mock('./services/platformApi', () => ({
  canManageUsers: vi.fn(),
  listAllRoles: vi.fn(),
  listPermissions: vi.fn(),
  createRole: vi.fn(),
  updateRole: vi.fn(),
  setRoleActive: vi.fn(),
}));

import * as api from './services/platformApi';
import { platformRoutes } from './routes';

const mocked = vi.mocked(api);

const permissions: BackendPermission[] = [
  { id: 'p1', code: 'mpdsr.dashboard.read', name: 'View dashboard', description: null, module: 'MPDSR' },
  { id: 'p2', code: 'mpdsr.case_reviews.read', name: 'View reviews', description: null, module: 'MPDSR' },
];
const chair: BackendRole = {
  id: 'r-chair',
  code: 'FACILITY_CHAIR',
  name: 'Facility MPDSR Chair',
  description: null,
  module: 'MPDSR',
  scopeType: 'ORGANIZATION',
  organizationLevel: 'FACILITY',
  isActive: true,
  isSystem: true,
  activeUserCount: 2,
  permissions: [{ permission: permissions[1] }],
};
const nurse: BackendRole = {
  ...chair,
  id: 'r-nurse',
  code: 'FACILITY_HEAD_NURSE',
  name: 'Facility Head Nurse',
  isSystem: false,
  activeUserCount: 0,
  permissions: [{ permission: permissions[0] }],
};
const old: BackendRole = { ...nurse, id: 'r-old', code: 'OLD_ROLE', name: 'Old Role', isActive: false };

const auth: AuthContextValue = {
  state: {
    status: 'signedIn',
    user: { id: 'me', firstName: 'Test', lastName: 'Admin', email: 'test.admin@mpdsr.test', status: 'ACTIVE', mustChangePassword: false, sessionId: 's1' },
  },
  signIn: vi.fn(),
  signOut: vi.fn(),
  endSession: vi.fn(),
  retry: vi.fn(),
} as unknown as AuthContextValue;

function renderAt(path: string) {
  const router = createMemoryRouter(platformRoutes, { initialEntries: [path] });
  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
  return router;
}

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

beforeEach(() => {
  vi.resetAllMocks();
  mocked.canManageUsers.mockResolvedValue(true);
  mocked.listAllRoles.mockResolvedValue([chair, nurse, old]);
  mocked.listPermissions.mockResolvedValue(permissions);
});
afterEach(cleanup);

describe('roles list', () => {
  it('shows active roles with where they apply and who holds them, and inactive ones on request', async () => {
    renderAt('/platform/roles');
    expect(await screen.findByText('Facility Head Nurse')).toBeTruthy();
    expect(screen.getByText('Built-in')).toBeTruthy();
    expect(screen.getAllByText('At a facility')).toHaveLength(2);
    expect(screen.queryByText('Old Role')).toBeNull();
    fireEvent.click(screen.getByLabelText('Show inactive roles'));
    expect(screen.getByText('Old Role')).toBeTruthy();
  });
});

describe('new role', () => {
  it('creates a role with the chosen permissions', async () => {
    mocked.createRole.mockResolvedValue(nurse);
    const router = renderAt('/platform/roles/new');
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Facility Head Nurse 2' } });
    expect(screen.getByText('Code: FACILITY_HEAD_NURSE_2')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Create role' }));
    expect(await screen.findByText(/Choose at least one permission/)).toBeTruthy();
    expect(mocked.createRole).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('View dashboard'));
    fireEvent.click(screen.getByRole('button', { name: 'Create role' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/platform/mpdsr/roles'));
    expect(mocked.createRole).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Facility Head Nurse 2', module: 'MPDSR', scopeType: 'ORGANIZATION', organizationLevel: 'FACILITY', permissionIds: ['p1'] }),
    );
  });
});

describe('programme roles', () => {
  it("shows only the programme's roles, and a new role starts in that programme", async () => {
    const lead: BackendRole = { ...nurse, id: 'r-lead', code: 'PROGRAM_LEAD', name: 'EmONC Program Lead', module: 'EMONC' };
    mocked.listAllRoles.mockResolvedValue([chair, lead]);
    const router = renderAt('/platform/emonc/roles');
    expect(await screen.findByText('EmONC Program Lead')).toBeTruthy();
    expect(screen.queryByText('Facility MPDSR Chair')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'New role' }));
    await waitFor(() => expect(router.state.location.search).toBe('?module=EMONC'));
    expect(((await screen.findByLabelText('Programme')) as HTMLSelectElement).value).toBe('EMONC');
  });
});

describe('edit role', () => {
  it("locks a built-in role's place and can't deactivate it", async () => {
    renderAt('/platform/roles/r-chair');
    expect(await screen.findByLabelText('View reviews')).toBeTruthy();
    expect((screen.getByLabelText('Where it applies') as HTMLSelectElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Deactivate role' })).toBeNull();
  });

  it('saves the new permission set', async () => {
    mocked.updateRole.mockResolvedValue();
    renderAt('/platform/roles/r-nurse');
    fireEvent.click(await screen.findByLabelText('View reviews'));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(mocked.updateRole).toHaveBeenCalledWith(nurse, expect.objectContaining({ permissionIds: ['p1', 'p2'] })));
  });

  it('deactivates after confirming', async () => {
    mocked.setRoleActive.mockResolvedValue();
    renderAt('/platform/roles/r-nurse');
    fireEvent.click(await screen.findByRole('button', { name: 'Deactivate role' }));
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(mocked.setRoleActive).toHaveBeenCalledWith('r-nurse', false));
  });
});
