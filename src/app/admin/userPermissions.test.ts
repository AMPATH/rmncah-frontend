import { describe, expect, it } from 'vitest';
import { readGrants, type PermissionGrant } from './services/userPermissionsApi';
import { expiryOf, grantStatus, permissionRows, permissionScopes, rolePermissions, sortGrants } from './utils/userPermissions';
import type { BackendPermission, BackendRole } from './services/platformApi';

const now = new Date('2026-12-04T12:00:00.000Z');
const grant = (id: string, extra: Partial<PermissionGrant> = {}): PermissionGrant => ({
  id,
  userId: 'u1',
  permissionId: 'p-export',
  organizationAssignmentId: 'oa-1',
  effect: 'GRANT',
  expiresAt: null,
  revokedAt: null,
  grantedAt: '2026-12-01T09:00:00.000Z',
  ...extra,
});
const permission = (code: string, module: BackendPermission['module'] = 'MPDSR'): BackendPermission => ({
  id: `p-${code}`,
  code,
  name: code,
  description: null,
  module,
});

describe('individual permissions', () => {
  it('tells active, expired and revoked grants apart', () => {
    expect(grantStatus(grant('g1'), now)).toBe('Active');
    expect(grantStatus(grant('g2', { expiresAt: '2026-12-01T23:59:59.000Z' }), now)).toBe('Expired');
    expect(grantStatus(grant('g3', { revokedAt: '2026-12-02T10:00:00.000Z' }), now)).toBe('Revoked');
  });

  it('lists active grants first, then the rest newest first', () => {
    const sorted = sortGrants(
      [
        grant('old', { revokedAt: '2026-11-02T10:00:00.000Z', grantedAt: '2026-11-01T09:00:00.000Z' }),
        grant('new', { revokedAt: '2026-12-02T10:00:00.000Z', grantedAt: '2026-12-02T09:00:00.000Z' }),
        grant('live', { grantedAt: '2026-10-01T09:00:00.000Z' }),
      ],
      now,
    );
    expect(sorted.map((item) => item.id)).toEqual(['live', 'new', 'old']);
  });

  it('shows each permission from the roles once, with every role it comes from', () => {
    const roles = [
      { name: 'Facility Chair', permissions: [{ permission: permission('mpdsr.reports.read') }, { permission: permission('mpdsr.cases.read') }] },
      { name: 'Head Nurse', permissions: [{ permission: permission('mpdsr.cases.read') }] },
    ] as BackendRole[];
    expect(rolePermissions(roles).map((entry) => [entry.permission.code, entry.roles])).toEqual([
      ['mpdsr.cases.read', ['Facility Chair', 'Head Nurse']],
      ['mpdsr.reports.read', ['Facility Chair']],
    ]);
  });

  it('reads a plain list or a list split into current and past grants', () => {
    expect(readGrants([{ id: 'g1', permissionId: 'p1', createdAt: '2026-12-01T09:00:00.000Z' }])[0]).toMatchObject({
      id: 'g1',
      permissionId: 'p1',
      grantedAt: '2026-12-01T09:00:00.000Z',
      revokedAt: null,
    });
    const split = readGrants({ active: [{ id: 'g1' }], history: [{ id: 'g1' }, { id: 'g2', revokedAt: '2026-12-02' }] });
    expect(split.map((item) => item.id)).toEqual(['g1', 'g2']);
    expect(readGrants(null)).toEqual([]);
  });

  it('ends an expiry at the close of the chosen day', () => {
    expect(expiryOf('2027-06-30')).toBe('2027-06-30T23:59:59.000Z');
  });
});

describe('permission lists', () => {
  const read = permission('mpdsr.reports.read');
  const exportIt = permission('mpdsr.reports.export');
  const users = permission('platform.users.read', 'PLATFORM');
  const reporter = { id: 'r1', name: 'Facility Reporter', module: 'MPDSR', permissions: [{ permission: read }] } as BackendRole;
  const org = { id: 'oa-1', userId: 'u1', level: 'FACILITY', countyId: null, subCountyId: null, facilityId: 'f1', communityUnitId: null, startDate: '2026-11-01', endDate: null, facility: { id: 'f1', name: 'TEST Facility 10' } } as const;

  it('makes one list per place, then the platform', () => {
    const scopes = permissionScopes([{ role: reporter, placeId: 'oa-1' }], [], [org], [read, exportIt, users], true);
    expect(scopes.map((scope) => [scope.key, scope.label])).toEqual([
      ['MPDSR:oa-1', 'TEST Facility 10'],
      ['PLATFORM', 'Whole platform'],
    ]);
  });

  it("ticks the role's permissions, and applies this person's removals and grants", () => {
    const [scope] = permissionScopes([{ role: reporter, placeId: 'oa-1' }], [], [org], [read, exportIt], false);
    expect(permissionRows(scope, [read, exportIt], []).map((row) => [row.permission.code, row.state])).toEqual([
      ['mpdsr.reports.export', 'off'],
      ['mpdsr.reports.read', 'role'],
    ]);
    const records = [
      grant('x1', { permissionId: read.id, effect: 'REMOVE' }),
      grant('g1', { permissionId: exportIt.id }),
    ];
    expect(permissionRows(scope, [read, exportIt], records).map((row) => [row.permission.code, row.state, row.on])).toEqual([
      ['mpdsr.reports.export', 'added', true],
      ['mpdsr.reports.read', 'removed', false],
    ]);
  });

  it('does not count a record from another place', () => {
    const [scope] = permissionScopes([{ role: reporter, placeId: 'oa-1' }], [], [org], [read], false);
    const rows = permissionRows(scope, [read], [grant('x1', { permissionId: read.id, effect: 'REMOVE', organizationAssignmentId: 'oa-2' })]);
    expect(rows[0].state).toBe('role');
  });
});
