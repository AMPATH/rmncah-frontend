import { describe, expect, it } from 'vitest';
import { readGrants, type PermissionGrant } from './services/userPermissionsApi';
import { expiryOf, grantStatus, rolePermissions, sortGrants } from './utils/userPermissions';
import type { BackendPermission, BackendRole } from './services/platformApi';

const now = new Date('2026-12-04T12:00:00.000Z');
const grant = (id: string, extra: Partial<PermissionGrant> = {}): PermissionGrant => ({
  id,
  userId: 'u1',
  permissionId: 'p-export',
  organizationAssignmentId: 'oa-1',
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
