// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('./services/platformApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./services/platformApi')>()),
  listPermissions: vi.fn(),
  orgAssignmentsOf: vi.fn(),
}));
vi.mock('./services/userPermissionsApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./services/userPermissionsApi')>()),
  listGrants: vi.fn(),
  grantPermission: vi.fn(),
  revokeGrant: vi.fn(),
}));

import UserPermissions from './components/UserPermissions';
import * as platform from './services/platformApi';
import * as grantsApi from './services/userPermissionsApi';
import type { BackendPermission, BackendRole, OrgAssignment } from './services/platformApi';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const permission = (code: string, name: string, module: BackendPermission['module'] = 'MPDSR'): BackendPermission => ({
  id: `p-${code}`,
  code,
  name,
  description: null,
  module,
});
const exportReports = permission('mpdsr.reports.export', 'Export reports');
const readReports = permission('mpdsr.reports.read', 'View reports');
const facility: OrgAssignment = {
  id: 'oa-1',
  userId: 'u1',
  level: 'FACILITY',
  countyId: null,
  subCountyId: null,
  facilityId: 'f1',
  communityUnitId: null,
  startDate: '2026-11-01',
  endDate: null,
  facility: { id: 'f1', name: 'TEST Facility 10' },
};
const chair = { name: 'Facility Chair', module: 'MPDSR', permissions: [{ permission: readReports }] } as BackendRole;

function renderSection(isMe = false) {
  render(<UserPermissions userId="u1" userName="Test Chair 01" roles={[chair]} canManage isMe={isMe} />);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(platform.listPermissions).mockImplementation(async (module) => (module === 'MPDSR' ? [readReports, exportReports] : []));
  vi.mocked(platform.orgAssignmentsOf).mockResolvedValue([facility]);
  vi.mocked(grantsApi.listGrants).mockResolvedValue([]);
  vi.mocked(grantsApi.grantPermission).mockResolvedValue();
  vi.mocked(grantsApi.revokeGrant).mockResolvedValue();
});
afterEach(cleanup);

describe('individual permissions section', () => {
  it('gives a permission at one of their places, without touching their role', async () => {
    renderSection();
    expect(await screen.findByText('None. Everything they can do comes from their roles.')).toBeTruthy();
    expect(screen.getByText('From their roles (1)')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Place'), { target: { value: 'oa-1' } });
    fireEvent.change(screen.getByLabelText('Permission'), { target: { value: 'p-mpdsr.reports.export' } });
    fireEvent.click(screen.getByRole('button', { name: 'Give permission' }));

    await waitFor(() =>
      expect(grantsApi.grantPermission).toHaveBeenCalledWith({
        userId: 'u1',
        permissionId: 'p-mpdsr.reports.export',
        organizationAssignmentId: 'oa-1',
      }),
    );
    expect(await screen.findByText('Export reports given to Test Chair 01.')).toBeTruthy();
  });

  it('says when their role already gives the chosen permission', async () => {
    renderSection();
    await screen.findByText('None. Everything they can do comes from their roles.');
    fireEvent.change(screen.getByLabelText('Permission'), { target: { value: 'p-mpdsr.reports.read' } });
    expect(screen.getByText('They already have this from Facility Chair.')).toBeTruthy();
  });

  it('lists grants with their place and status, and revokes after a confirmation', async () => {
    vi.mocked(grantsApi.listGrants).mockResolvedValue([
      {
        id: 'g1',
        userId: 'u1',
        permissionId: exportReports.id,
        organizationAssignmentId: 'oa-1',
        expiresAt: '2099-06-30T23:59:59.000Z',
        revokedAt: null,
        grantedAt: '2026-12-01T09:00:00.000Z',
        permission: exportReports,
      },
    ]);
    renderSection();
    const table = await screen.findByRole('table', { name: 'Individual permissions' });
    const row = within(table).getByText('Export reports').closest('tr') as HTMLElement;
    expect(within(row).getByText('TEST Facility 10')).toBeTruthy();
    expect(within(row).getByText('Active')).toBeTruthy();

    fireEvent.click(within(row).getByRole('button', { name: 'Revoke' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Revoke' }).at(-1) as HTMLElement);
    await waitFor(() => expect(grantsApi.revokeGrant).toHaveBeenCalledWith('g1'));
  });

  it('does not let an admin give permissions to themselves', async () => {
    renderSection(true);
    expect(await screen.findByText("This is your own account, so you can't give yourself permissions here.")).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Give permission' })).toBeNull();
  });
});
