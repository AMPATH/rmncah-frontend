// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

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
import { AuthError } from '../auth/services/authApi';
import * as platform from './services/platformApi';
import * as grantsApi from './services/userPermissionsApi';
import type { BackendPermission, BackendRole, OrgAssignment } from './services/platformApi';
import type { PermissionGrant } from './services/userPermissionsApi';
import type { HeldRole } from './utils/roleRules';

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
const chair = { id: 'r-chair', name: 'Facility Chair', module: 'MPDSR', permissions: [{ permission: readReports }] } as BackendRole;
const heldChair: HeldRole = { assignmentId: 'a1', role: chair, place: 'TEST Facility 10', placeId: 'oa-1' };

const record = (id: string, extra: Partial<PermissionGrant>): PermissionGrant => ({
  id,
  userId: 'u1',
  permissionId: readReports.id,
  organizationAssignmentId: 'oa-1',
  effect: 'GRANT',
  expiresAt: null,
  revokedAt: null,
  grantedAt: '2026-12-01T09:00:00.000Z',
  ...extra,
});

function renderSection({ isMe = false, held = [heldChair] }: { isMe?: boolean; held?: HeldRole[] } = {}) {
  render(<UserPermissions userId="u1" userName="Test Chair 01" held={held} canManage isMe={isMe} />);
}

const box = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(platform.listPermissions).mockImplementation(async (module) => (module === 'MPDSR' ? [readReports, exportReports] : []));
  vi.mocked(platform.orgAssignmentsOf).mockResolvedValue([facility]);
  vi.mocked(grantsApi.listGrants).mockResolvedValue([]);
  vi.mocked(grantsApi.grantPermission).mockResolvedValue();
  vi.mocked(grantsApi.revokeGrant).mockResolvedValue();
});
afterEach(cleanup);

describe('permissions section', () => {
  it("comes with the role's permissions already ticked at their place", async () => {
    renderSection();
    expect(await screen.findByText('MPDSR · TEST Facility 10')).toBeTruthy();
    expect(screen.getByText('1 of 2 on')).toBeTruthy();
    expect(box('View reports').checked).toBe(true);
    expect(screen.getByText('From Facility Chair')).toBeTruthy();
    expect(box('Export reports').checked).toBe(false);
  });

  it("takes a role's permission away from this person only", async () => {
    renderSection();
    await screen.findByText('MPDSR · TEST Facility 10');
    fireEvent.click(box('View reports'));
    await waitFor(() =>
      expect(grantsApi.grantPermission).toHaveBeenCalledWith({
        userId: 'u1',
        permissionId: readReports.id,
        organizationAssignmentId: 'oa-1',
        effect: 'REMOVE',
      }),
    );
    expect(await screen.findByText('View reports taken away from Test Chair 01.')).toBeTruthy();
  });

  it('gives an extra permission to this person only', async () => {
    renderSection();
    await screen.findByText('MPDSR · TEST Facility 10');
    fireEvent.click(box('Export reports'));
    await waitFor(() =>
      expect(grantsApi.grantPermission).toHaveBeenCalledWith({ userId: 'u1', permissionId: exportReports.id, organizationAssignmentId: 'oa-1' }),
    );
    expect(await screen.findByText('Export reports given to Test Chair 01.')).toBeTruthy();
  });

  it('shows a removed role permission unticked and gives it back', async () => {
    vi.mocked(grantsApi.listGrants).mockResolvedValue([record('x1', { effect: 'REMOVE' })]);
    renderSection();
    await screen.findByText('1 changed for this person');
    expect(box('View reports').checked).toBe(false);
    expect(screen.getByText('Taken away from this person (Facility Chair gives it)')).toBeTruthy();
    fireEvent.click(box('View reports'));
    await waitFor(() => expect(grantsApi.revokeGrant).toHaveBeenCalledWith('x1'));
    expect(await screen.findByText('View reports given back to Test Chair 01.')).toBeTruthy();
  });

  it('shows a permission given to them alone ticked, and takes it away again', async () => {
    vi.mocked(grantsApi.listGrants).mockResolvedValue([record('g1', { permissionId: exportReports.id, permission: exportReports })]);
    renderSection();
    await screen.findByText('2 of 2 on');
    expect(box('Export reports').checked).toBe(true);
    expect(screen.getByText('Given to this person')).toBeTruthy();
    fireEvent.click(box('Export reports'));
    await waitFor(() => expect(grantsApi.revokeGrant).toHaveBeenCalledWith('g1'));
  });

  it('ignores revoked records', async () => {
    vi.mocked(grantsApi.listGrants).mockResolvedValue([record('x2', { effect: 'REMOVE', revokedAt: '2026-12-02T10:00:00.000Z' })]);
    renderSection();
    await screen.findByText('MPDSR · TEST Facility 10');
    expect(box('View reports').checked).toBe(true);
    expect(screen.queryByText(/changed for this person/)).toBeNull();
  });

  it('says plainly when the backend cannot take permissions away yet', async () => {
    vi.mocked(grantsApi.grantPermission).mockRejectedValue(new AuthError(400, 'property effect should not exist'));
    renderSection();
    await screen.findByText('MPDSR · TEST Facility 10');
    fireEvent.click(box('View reports'));
    expect(await screen.findByText("The backend can't take a role's permission away from one person yet. It needs the backend team's update.")).toBeTruthy();
  });

  it('keeps a role held with no place read-only', async () => {
    const pcn = { id: 'r-pcn', name: 'PCN Coordinator', module: 'MPDSR', permissions: [{ permission: readReports }] } as BackendRole;
    renderSection({ held: [{ assignmentId: 'a2', role: pcn, place: '', placeId: null }] });
    expect(await screen.findByText('MPDSR · No fixed place')).toBeTruthy();
    expect(box('View reports').disabled).toBe(true);
    expect(screen.getByText("A role held with no place can't be changed for one person.")).toBeTruthy();
  });

  it('says when they have no roles yet', async () => {
    vi.mocked(platform.listPermissions).mockResolvedValue([]);
    render(<UserPermissions userId="u1" userName="Test Holder 01" held={[]} canManage={false} isMe={false} />);
    expect(await screen.findByText('No roles yet. Give them a role and its permissions show here.')).toBeTruthy();
  });

  it('does not let an admin change their own permissions', async () => {
    renderSection({ isMe: true });
    expect(await screen.findByText("This is your own account, so you can't change your own permissions here.")).toBeTruthy();
    expect(box('View reports').disabled).toBe(true);
  });
});
