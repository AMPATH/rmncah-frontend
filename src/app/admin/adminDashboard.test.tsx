// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AuthContext, type AuthContextValue } from '../auth/context/AuthContext';
import type { BackendRole, BackendUser, RoleAssignment } from './services/platformApi';

vi.mock('./services/platformApi', () => ({
  listUsers: vi.fn(),
  listRoles: vi.fn(),
  listAllRoles: vi.fn(),
  listRoleAssignments: vi.fn(),
  listOrgAssignments: vi.fn(),
  listAuditLogs: vi.fn(),
  listAuditPage: vi.fn(),
  getUser: vi.fn(),
  roleAssignmentsOf: vi.fn(),
  orgAssignmentsOf: vi.fn(),
}));

// The overview's charts draw with SVG measurements jsdom doesn't have, so they are left out here.
vi.mock('./components/OverviewCharts', () => ({
  StatusChart: () => null,
  AddedChart: () => null,
}));

import * as api from './services/platformApi';
import { platformRoutes } from './routes';

const mocked = vi.mocked(api);

const user = (id: string, lastName: string): BackendUser => ({
  id,
  firstName: 'Test',
  lastName,
  email: `${id}@rmncah.test`,
  phoneNumber: null,
  cadreId: null,
  status: 'ACTIVE',
  mustChangePassword: false,
  lastLoginAt: null,
  createdAt: '2026-11-01T08:00:00Z',
  updatedAt: '2026-11-01T08:00:00Z',
});
const role = (id: string, name: string, module: BackendRole['module']): BackendRole => ({
  id,
  code: id.toUpperCase(),
  name,
  description: null,
  module,
  isActive: true,
  isSystem: true,
  activeUserCount: 1,
  permissions: [{ permission: { id: `p-${id}`, code: 'x.y.read', name: 'Read', description: null, module } }],
});
const assignment = (id: string, userId: string, roleId: string): RoleAssignment => ({
  id,
  userId,
  roleId,
  organizationAssignmentId: null,
  assignedAt: '2026-11-01',
  expiresAt: null,
  revokedAt: null,
});
const roles = [role('rep', 'Facility Reporter', 'MPDSR'), role('men', 'Mentor', 'EMONC')];

const auth = {
  state: { status: 'signedIn', user: { ...user('me', 'Admin'), sessionId: 's1', platformPermissions: ['platform.users.read', 'platform.audit_logs.read'] } },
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

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

beforeEach(() => {
  vi.resetAllMocks();
  mocked.listUsers.mockResolvedValue([user('u1', 'Reporter 01'), user('u2', 'Mentor 01')]);
  mocked.listRoles.mockResolvedValue(roles);
  mocked.listAllRoles.mockResolvedValue(roles);
  mocked.listRoleAssignments.mockResolvedValue([assignment('a1', 'u1', 'rep'), assignment('a2', 'u2', 'men')]);
  mocked.listOrgAssignments.mockResolvedValue([]);
  mocked.listAuditLogs.mockResolvedValue([
    {
      id: 'l1',
      action: 'ROLE_ASSIGNED',
      entityType: 'USER_ROLE_ASSIGNMENT',
      entityId: 'a1',
      details: { userId: 'u1', roleId: 'rep' },
      createdAt: '2026-12-01T09:00:00Z',
      actor: { id: 'me', firstName: 'Test', lastName: 'Admin' },
    },
  ]);
});
afterEach(cleanup);

describe('admin dashboard', () => {
  it('opens on the overview, with each programme and the latest changes', async () => {
    const router = renderAt('/platform');
    expect(await screen.findByRole('heading', { name: /^Good (morning|afternoon|evening), Test Admin$/ })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/platform/overview');
    expect(screen.getByText('People on the platform')).toBeTruthy();
    const mpdsr = screen.getByRole('region', { name: 'MPDSR' });
    expect(within(mpdsr).getByText('Facility Reporter')).toBeTruthy();
    expect(screen.getByText('Gave Test Reporter 01 the role Facility Reporter')).toBeTruthy();
  });

  it("still shows the overview when the server has no activity log", async () => {
    mocked.listAuditLogs.mockRejectedValue(new Error('404'));
    renderAt('/platform/overview');
    expect(await screen.findByText("The activity log isn't available on this server yet.")).toBeTruthy();
    expect(screen.getByText('People on the platform')).toBeTruthy();
  });

  it('hides the activity log from an administrator whose role does not include it', async () => {
    const withoutLog = {
      ...auth,
      state: { status: 'signedIn', user: { ...user('me', 'Admin'), sessionId: 's1', platformPermissions: ['platform.users.read'] } },
    } as unknown as AuthContextValue;
    render(
      <AuthContext.Provider value={withoutLog}>
        <RouterProvider router={createMemoryRouter(platformRoutes, { initialEntries: ['/platform/overview'] })} />
      </AuthContext.Provider>,
    );
    expect(await screen.findByText('People on the platform')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Recent activity' })).toBeNull();
    expect(mocked.listAuditLogs).not.toHaveBeenCalled();
    const sidebar = screen.getByRole('navigation', { name: 'Platform administration' });
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Platform' }));
    expect(within(sidebar).queryByRole('link', { name: 'Activity log' })).toBeNull();
  });

  it("goes from the sidebar to a programme's users, showing only that programme's people", async () => {
    const router = renderAt('/platform/overview');
    const sidebar = await screen.findByRole('navigation', { name: 'Platform administration' });
    // A programme's pages show once its name is clicked.
    expect(within(sidebar).queryByRole('link', { name: 'Users' })).toBeNull();
    const emonc = within(sidebar).getByRole('button', { name: 'EmONC' });
    fireEvent.click(emonc);
    expect(emonc.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(within(sidebar).getByRole('link', { name: 'Users' }));
    expect(await screen.findByRole('heading', { name: 'EmONC users' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/platform/emonc/users');
    expect(await screen.findByText('Test Mentor 01')).toBeTruthy();
    expect(screen.queryByText('Test Reporter 01')).toBeNull();
    expect(screen.queryByLabelText('Programme')).toBeNull();
  });

  it("opens the programme of the page showing, and closes it on a click", async () => {
    renderAt('/platform/mpdsr/roles');
    const sidebar = await screen.findByRole('navigation', { name: 'Platform administration' });
    const mpdsr = within(sidebar).getByRole('button', { name: 'MPDSR' });
    expect(mpdsr.getAttribute('aria-expanded')).toBe('true');
    expect(within(sidebar).getByRole('link', { name: 'Roles' })).toBeTruthy();
    fireEvent.click(mpdsr);
    expect(within(sidebar).queryByRole('link', { name: 'Roles' })).toBeNull();
  });

  it('goes back to the programme list a user was opened from', async () => {
    mocked.getUser.mockResolvedValue(user('u2', 'Mentor 01'));
    mocked.roleAssignmentsOf.mockResolvedValue([assignment('a2', 'u2', 'men')]);
    mocked.orgAssignmentsOf.mockResolvedValue([]);
    const router = renderAt('/platform/emonc/users');
    fireEvent.click(await screen.findByRole('link', { name: 'Test Mentor 01' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/platform/users/u2'));
    fireEvent.click(await screen.findByRole('button', { name: 'Back' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/platform/emonc/users'));
  });

  it('goes to all users when a user page was opened directly', async () => {
    mocked.getUser.mockResolvedValue(user('u2', 'Mentor 01'));
    mocked.roleAssignmentsOf.mockResolvedValue([]);
    mocked.orgAssignmentsOf.mockResolvedValue([]);
    const router = renderAt('/platform/users/u2');
    fireEvent.click(await screen.findByRole('button', { name: 'Back' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/platform/users'));
  });
});

describe('activity log page', () => {
  it('shows a page at a time with the programme of each entry, and moves between pages', async () => {
    mocked.listUsers.mockResolvedValue([user('me', 'Admin')]);
    mocked.listAllRoles.mockResolvedValue(roles);
    const entry = (id: string, module: string) => ({
      id,
      action: 'CASE_SUBMITTED',
      entityType: 'ROLE' as const,
      entityId: 'x',
      details: {},
      createdAt: '2026-12-01T09:00:00Z',
      actor: null,
      module,
    });
    mocked.listAuditPage.mockImplementation(async (page: number) => ({
      items: page === 1 ? [entry('a1', 'MPDSR'), entry('a2', 'AUTH')] : [entry('b1', 'EMONC')],
      total: 25,
    }));
    renderAt('/platform/activity');

    const table = await screen.findByRole('table', { name: 'Activity log' });
    expect(await within(table).findByText('MPDSR')).toBeTruthy();
    expect(within(table).getByText('Platform')).toBeTruthy();
    expect(mocked.listAuditPage).toHaveBeenCalledWith(1, 20);
    fireEvent.click(screen.getByRole('button', { name: /^Page ?2$/ }));
    expect(await within(await screen.findByRole('table', { name: 'Activity log' })).findByText('EmONC')).toBeTruthy();
    expect(mocked.listAuditPage).toHaveBeenCalledWith(2, 20);
  });
});

describe('side menu', () => {
  it('has a top bar with the AMPATH logo and the name', async () => {
    mocked.listUsers.mockResolvedValue([user('me', 'Admin')]);
    mocked.listAllRoles.mockResolvedValue(roles);
    mocked.listAuditPage.mockResolvedValue({ items: [], total: 0 });
    renderAt('/platform/activity');
    const bar = await screen.findByRole('banner');
    expect(within(bar).getByRole('img', { name: 'AMPATH' })).toBeTruthy();
    expect(within(bar).getByRole('link', { name: /Administration/ }).getAttribute('href')).toBe('/platform/overview');
  });

  it('closes to a strip of icons and remembers it', async () => {
    localStorage.clear();
    mocked.listUsers.mockResolvedValue([user('me', 'Admin')]);
    mocked.listAllRoles.mockResolvedValue(roles);
    mocked.listAuditPage.mockResolvedValue({ items: [], total: 0 });
    renderAt('/platform/activity');
    const nav = await screen.findByRole('navigation', { name: 'Platform administration' });
    fireEvent.click(screen.getByRole('button', { name: 'Close menu' }));
    expect(nav.parentElement?.className).toContain('admin-sidebar-slot--rail');
    expect(localStorage.getItem('admin.menuOpen')).toBe('false');
    // Closed, a programme's icon opens the menu with its pages showing.
    fireEvent.click(within(nav).getByRole('button', { name: 'MPDSR' }));
    expect(nav.parentElement?.className).not.toContain('admin-sidebar-slot--rail');
    expect(within(nav).getByRole('button', { name: 'MPDSR' }).getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Close menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(nav.parentElement?.className).not.toContain('admin-sidebar-slot--rail');
  });
});

