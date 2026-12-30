// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AuthContext, type AuthContextValue } from '../auth/context/AuthContext';
import type { BackendRole, BackendUser, RoleAssignment } from './services/platformApi';
import { AuthError } from '../auth/services/authApi';

vi.mock('./services/platformApi', () => ({
  listUsers: vi.fn(),
  listRoles: vi.fn(),
  listRoleAssignments: vi.fn(),
  listOrgAssignments: vi.fn(),
  getUser: vi.fn(),
  roleAssignmentsOf: vi.fn(),
  orgAssignmentsOf: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deactivateUser: vi.fn(),
  deleteUserPermanently: vi.fn(),
  restoreUser: vi.fn(),
  resendInvitation: vi.fn(),
  revokeRole: vi.fn(),
  assignRole: vi.fn(),
  listCounties: vi.fn(),
  listSubCounties: vi.fn(),
  listFacilities: vi.fn(),
  listCommunityUnits: vi.fn(),
}));

import * as api from './services/platformApi';
import { platformRoutes } from './routes';

// Page numbers (PaginationNav) watch the screen width, which jsdom can't report.
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const mocked = vi.mocked(api);

const user = (id: string, firstName: string, lastName: string, extra: Partial<BackendUser> = {}): BackendUser => ({
  id,
  firstName,
  lastName,
  email: `${firstName}.${lastName}@mpdsr.test`.toLowerCase().replace(/ /g, ''),
  phoneNumber: null,
  cadreId: null,
  status: 'ACTIVE',
  mustChangePassword: false,
  lastLoginAt: null,
  createdAt: '2026-11-01T08:00:00.000Z',
  updatedAt: '2026-11-01T08:00:00.000Z',
  ...extra,
});

const admin = user('me', 'Test', 'Admin');
// What sign-in gives a System Administrator.
const adminAccess = { platformPermissions: ['platform.users.read'] };
const reporter = user('u1', 'Test', 'Reporter 01');
const roles: BackendRole[] = [
  { id: 'r-admin', code: 'SYSTEM_ADMIN', name: 'System Administrator', description: null, module: 'PLATFORM' },
  { id: 'r-rep', code: 'FACILITY_REPORTER', name: 'Facility Reporter', description: null, module: 'MPDSR' },
  { id: 'r-lead', code: 'PROGRAM_LEAD', name: 'Program Lead', description: null, module: 'EMONC' },
];
const reporterRole: RoleAssignment = {
  id: 'a1',
  userId: 'u1',
  roleId: 'r-rep',
  organizationAssignmentId: 'o1',
  assignedAt: '2026-11-01',
  expiresAt: null,
  revokedAt: null,
  organizationAssignment: {
    id: 'o1',
    userId: 'u1',
    level: 'FACILITY',
    countyId: null,
    subCountyId: null,
    facilityId: 'f1',
    communityUnitId: null,
    startDate: '2026-11-01',
    endDate: null,
    facility: { id: 'f1', name: 'Huruma SCH' },
  },
};

const auth: AuthContextValue = {
  state: { status: 'signedIn', user: { ...admin, ...adminAccess, sessionId: 's1' } },
  signIn: vi.fn(),
  signOut: vi.fn(),
  endSession: vi.fn(),
  retry: vi.fn(),
};

function renderAt(path: string, value: AuthContextValue = auth) {
  const router = createMemoryRouter(platformRoutes, { initialEntries: [path] });
  render(
    <AuthContext.Provider value={value}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
  return router;
}

// Carbon's text inputs and lists measure themselves; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

beforeEach(() => {
  vi.resetAllMocks();
  mocked.listRoles.mockResolvedValue(roles);
  mocked.listOrgAssignments.mockResolvedValue([]);
  mocked.orgAssignmentsOf.mockResolvedValue([]);
  mocked.listCounties.mockResolvedValue([]);
});
afterEach(cleanup);

describe('users list', () => {
  it('shows every user with their roles, and filters them', async () => {
    mocked.listUsers.mockResolvedValue([admin, reporter]);
    mocked.listRoleAssignments.mockResolvedValue([reporterRole]);
    renderAt('/platform/users');

    expect(await screen.findByText('Test Reporter 01')).toBeTruthy();
    expect(screen.getByText('MPDSR: Facility Reporter')).toBeTruthy();
    expect(screen.getByText('Showing 2 of 2 users')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Name, email or phone'), { target: { value: 'reporter' } });
    expect(screen.getByText('Showing 1 of 2 users')).toBeTruthy();
    // The signed-in admin's name stays in the side menu; the list itself no longer shows them.
    expect(within(screen.getByRole('main')).queryByText('Test Admin')).toBeNull();
  });

  it('shows 20 users a page', async () => {
    const many = Array.from({ length: 25 }, (_, index) => user(`u${index}`, 'Test', `User ${String(index + 1).padStart(2, '0')}`));
    mocked.listUsers.mockResolvedValue(many);
    mocked.listRoleAssignments.mockResolvedValue([]);
    renderAt('/platform/users');

    expect(await screen.findByText('Test User 01')).toBeTruthy();
    expect(screen.queryByText('Test User 21')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Page ?2$/ }));
    expect(screen.getByText('Test User 21')).toBeTruthy();
  });

  it('offers to try again when the users cannot be loaded', async () => {
    mocked.listUsers.mockRejectedValueOnce(new Error('down')).mockResolvedValue([reporter]);
    mocked.listRoleAssignments.mockResolvedValue([]);
    renderAt('/platform/users');

    expect(await screen.findByText("Couldn't load users")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Test Reporter 01')).toBeTruthy();
  });

  it('turns away someone who is not an administrator', async () => {
    const mentor: AuthContextValue = {
      ...auth,
      state: { status: 'signedIn', user: { ...admin, sessionId: 's1', roles: [{ code: 'MENTOR', module: 'EMONC' }], platformPermissions: [] } },
    };
    renderAt('/platform/users', mentor);
    expect(await screen.findByText('Only a system administrator can manage users.')).toBeTruthy();
    expect(mocked.listUsers).not.toHaveBeenCalled();
  });
});

describe('add user', () => {
  it('checks the form, then creates the user and opens their page', async () => {
    mocked.createUser.mockResolvedValue(user('u9', 'Test', 'Mentor 01'));
    mocked.getUser.mockResolvedValue(user('u9', 'Test', 'Mentor 01', { status: 'PENDING' }));
    mocked.roleAssignmentsOf.mockResolvedValue([]);
    const router = renderAt('/platform/users/new');

    fireEvent.click(await screen.findByRole('button', { name: 'Add and send invitation' }));
    expect(screen.getByText('Enter a first name.')).toBeTruthy();
    expect(mocked.createUser).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Test' } });
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Mentor 01' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test.mentor01@mpdsr.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add and send invitation' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/platform/users/u9'));
    expect(mocked.createUser).toHaveBeenCalledWith({
      firstName: 'Test',
      lastName: 'Mentor 01',
      email: 'test.mentor01@mpdsr.test',
      phoneNumber: '',
    });
    expect(await screen.findByText(/Invitation sent to/)).toBeTruthy();
  });

  it('says so when the account was created but the email failed', async () => {
    mocked.createUser.mockResolvedValue({ ...user('u9', 'Test', 'Mentor 01'), invitationSent: false });
    mocked.getUser.mockResolvedValue(user('u9', 'Test', 'Mentor 01', { status: 'PENDING' }));
    mocked.roleAssignmentsOf.mockResolvedValue([]);
    renderAt('/platform/users/new');

    fireEvent.change(await screen.findByLabelText('First name'), { target: { value: 'Test' } });
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Mentor 01' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test.mentor01@mpdsr.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add and send invitation' }));

    expect(await screen.findByText(/was not sent. Use Resend invitation/)).toBeTruthy();
    expect(screen.queryByText(/Invitation sent to/)).toBeNull();
  });
});

describe('user page', () => {
  beforeEach(() => {
    mocked.getUser.mockResolvedValue(reporter);
    mocked.roleAssignmentsOf.mockResolvedValue([reporterRole]);
  });

  it('asks before removing a role', async () => {
    mocked.revokeRole.mockResolvedValue();
    renderAt('/platform/users/u1');

    expect(await screen.findByText(/Facility Reporter at Huruma SCH/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Facility Reporter at Huruma SCH' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove Facility Reporter?' });
    expect(mocked.revokeRole).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(mocked.revokeRole).toHaveBeenCalledWith('a1'));
  });

  it('gives a programme-wide role without asking for a place', async () => {
    mocked.assignRole.mockResolvedValue();
    renderAt('/platform/users/u1');

    fireEvent.change(await screen.findByLabelText('Programme'), { target: { value: 'PLATFORM' } });
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'r-admin' } });
    expect(screen.getByText('This role covers the whole programme.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Give role' }));
    await waitFor(() => expect(mocked.assignRole).toHaveBeenCalledWith('u1', 'r-admin', null));
  });

  it('needs a county before giving Program Lead', async () => {
    renderAt('/platform/users/u1');
    fireEvent.change(await screen.findByLabelText('Programme'), { target: { value: 'EMONC' } });
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'r-lead' } });
    expect(screen.getByText('This role covers one county.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Give role' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('needs a place before giving a facility role', async () => {
    renderAt('/platform/users/u1');
    fireEvent.change(await screen.findByLabelText('Role'), { target: { value: 'r-rep' } });
    expect(screen.getByText('This role covers one facility.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Give role' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('says when a sub-county has no facilities yet', async () => {
    mocked.listCounties.mockResolvedValue([{ id: 'c1', name: 'Uasin Gishu' }]);
    mocked.listSubCounties.mockResolvedValue([{ id: 's1', name: 'TURBO' }]);
    mocked.listFacilities.mockResolvedValue([]);
    renderAt('/platform/users/u1');
    fireEvent.change(await screen.findByLabelText('Role'), { target: { value: 'r-rep' } });

    fireEvent.click(await screen.findByPlaceholderText('Type or choose a county'));
    fireEvent.click(await screen.findByText('Uasin Gishu'));
    fireEvent.click(await screen.findByPlaceholderText('Type or choose a sub-county'));
    fireEvent.click(await screen.findByText('TURBO'));

    expect(await screen.findByPlaceholderText('No facilities in this sub-county yet')).toBeTruthy();
    expect(mocked.listFacilities).toHaveBeenCalledWith('s1');
  });

  it('does not offer to deactivate your own account', async () => {
    mocked.getUser.mockResolvedValue(admin);
    mocked.roleAssignmentsOf.mockResolvedValue([]);
    renderAt('/platform/users/me');
    expect(await screen.findByText("This is your own account, so you can't deactivate it here.")).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Deactivate account' })).toBeNull();
  });
});

describe('deleting a user permanently', () => {
  const deleter: AuthContextValue = {
    ...auth,
    state: { status: 'signedIn', user: { ...admin, sessionId: 's1', platformPermissions: ['platform.users.read', 'platform.users.delete_permanently'] } },
  };

  beforeEach(() => {
    mocked.roleAssignmentsOf.mockResolvedValue([]);
    mocked.listUsers.mockResolvedValue([admin]);
    mocked.listRoleAssignments.mockResolvedValue([]);
  });

  it('asks first, deletes a deactivated account and goes back to the list', async () => {
    mocked.getUser.mockResolvedValue({ ...reporter, status: 'DEACTIVATED' });
    mocked.deleteUserPermanently.mockResolvedValue();
    const router = renderAt('/platform/users/u1', deleter);

    fireEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Test Reporter 01 permanently?' });
    expect(mocked.deleteUserPermanently).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete permanently' }));
    await waitFor(() => expect(mocked.deleteUserPermanently).toHaveBeenCalledWith('u1'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/platform/users'));
    expect(await screen.findByText('Test Reporter 01 was deleted permanently.')).toBeTruthy();
  });

  it('offers it for a pending account too', async () => {
    mocked.getUser.mockResolvedValue({ ...reporter, status: 'PENDING' });
    renderAt('/platform/users/u1', deleter);
    expect(await screen.findByRole('button', { name: 'Delete account' })).toBeTruthy();
  });

  it('asks to deactivate an active account first', async () => {
    mocked.getUser.mockResolvedValue(reporter);
    renderAt('/platform/users/u1', deleter);
    expect(await screen.findByText('To delete this account permanently, deactivate it first.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete account' })).toBeNull();
  });

  it('shows why the backend refused and stays on the page', async () => {
    mocked.getUser.mockResolvedValue({ ...reporter, status: 'DEACTIVATED' });
    mocked.deleteUserPermanently.mockRejectedValue(
      new AuthError(409, 'The account cannot be permanently deleted because protected records still reference it.'),
    );
    const router = renderAt('/platform/users/u1', deleter);

    fireEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Delete Test Reporter 01 permanently?' })).getByRole('button', { name: 'Delete permanently' }));
    expect(await screen.findByText(/protected records still reference it/)).toBeTruthy();
    expect(router.state.location.pathname).toBe('/platform/users/u1');
  });

  // The backend answers 404 for a deactivated account but still lists it.
  it('opens a deactivated account the backend no longer finds, so it can be deleted or restored', async () => {
    mocked.getUser.mockRejectedValue(new AuthError(404, 'User with ID u1 not found'));
    mocked.listUsers.mockResolvedValue([admin, { ...reporter, status: 'DEACTIVATED' }]);
    renderAt('/platform/users/u1', deleter);
    expect(await screen.findByRole('button', { name: 'Delete account' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Restore account' })).toBeTruthy();
    // These need the account to be restored first.
    expect(screen.queryByRole('button', { name: 'Edit details' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Roles' })).toBeNull();
  });

  it('still says when the account does not exist', async () => {
    mocked.getUser.mockRejectedValue(new AuthError(404, 'User with ID u1 not found'));
    renderAt('/platform/users/u1', deleter);
    expect(await screen.findByText('User with ID u1 not found')).toBeTruthy();
  });

  it('is not offered without the permission', async () => {
    mocked.getUser.mockResolvedValue({ ...reporter, status: 'DEACTIVATED' });
    renderAt('/platform/users/u1');
    expect(await screen.findByRole('button', { name: 'Restore account' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete account' })).toBeNull();
  });
});

describe('platform header', () => {
  it('logs out from the account menu, after asking, for an administrator with no programme', async () => {
    mocked.listUsers.mockResolvedValue([admin]);
    mocked.listRoleAssignments.mockResolvedValue([]);
    const adminOnly: AuthContextValue = {
      ...auth,
      state: { status: 'signedIn', user: { ...admin, ...adminAccess, sessionId: 's1', roles: [{ code: 'SYSTEM_ADMIN', module: 'PLATFORM' }] } },
    };
    renderAt('/platform/users', adminOnly);

    expect((await screen.findAllByText('Test Admin')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'Programmes' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(auth.signOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(auth.signOut).toHaveBeenCalledWith('You are signed out.');
  });

  it('offers a way back to an administrator who also has a programme', async () => {
    mocked.listUsers.mockResolvedValue([admin]);
    mocked.listRoleAssignments.mockResolvedValue([]);
    const withProgramme: AuthContextValue = {
      ...auth,
      state: {
        status: 'signedIn',
        user: { ...admin, ...adminAccess, sessionId: 's1', roles: [{ code: 'FACILITY_REPORTER', module: 'MPDSR' }] },
      },
    };
    renderAt('/platform/users', withProgramme);

    expect(await screen.findByRole('link', { name: 'Programmes' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Account menu' })).toBeTruthy();
  });
});
