import { describe, expect, it } from 'vitest';
import type { AuditLog, BackendRole, BackendUser, RoleAssignment } from './services/platformApi';
import { accountsByStatus, addedPerMonth, buildOverview, describeLog } from './utils/overview';
import { rolesPath, usersPath } from './utils/adminPaths';

const today = new Date('2026-12-01T12:00:00Z');
const user = (id: string, lastName: string, extra: Partial<BackendUser> = {}): BackendUser => ({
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
  ...extra,
});
const role = (id: string, name: string, module: BackendRole['module'], extra: Partial<BackendRole> = {}): BackendRole => ({
  id,
  code: id.toUpperCase(),
  name,
  description: null,
  module,
  isActive: true,
  isSystem: true,
  activeUserCount: 1,
  permissions: [{ permission: { id: `p-${id}`, code: 'x.y.read', name: 'Read', description: null, module } }],
  ...extra,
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

const reporter = role('rep', 'Facility Reporter', 'MPDSR');
const mentor = role('men', 'Mentor', 'EMONC');
const nurse = role('nurse', 'Facility Head Nurse', 'MPDSR', { isSystem: false, activeUserCount: 0, permissions: [] });
const users = [
  user('u1', 'Both 01'),
  user('u2', 'Reporter 01'),
  user('u3', 'Invited 01', { status: 'PENDING', createdAt: '2026-11-29T08:00:00Z' }),
  user('u4', 'Gone 01', { status: 'DEACTIVATED' }),
];
const roleAssignments = [assignment('a1', 'u1', 'rep'), assignment('a2', 'u1', 'men'), assignment('a3', 'u2', 'rep')];

describe('overview', () => {
  const overview = buildOverview({ users, roles: [reporter, mentor, nurse], roleAssignments, orgs: [], today });

  it('counts people, invitations, roles and people in both programmes', () => {
    expect(overview.figures.map((figure) => figure.value)).toEqual([3, 1, 3, 1]);
    expect(overview.figures[1].note).toBe('1 older than a day');
    expect(overview.figures[2].note).toBe('1 made by an admin');
  });

  it('sums up each programme with people per role', () => {
    const [mpdsr, emonc] = overview.programmes;
    expect(mpdsr).toMatchObject({ name: 'MPDSR', people: 2, roles: 2 });
    expect(mpdsr.bars.map((bar) => [bar.name, bar.count, bar.share])).toEqual([
      ['Facility Reporter', 2, 100],
      ['Facility Head Nurse', 0, 0],
    ]);
    expect(emonc).toMatchObject({ people: 1, roles: 1 });
  });

  it('lists what needs attention, most urgent first', () => {
    expect(overview.attention.map((item) => item.text)).toEqual([
      '1 invitation has waited more than a day',
      'Facility Head Nurse has no permissions',
      '1 person has no role yet',
      "Facility Head Nurse isn't given to anyone yet",
    ]);
  });
});

describe('activity', () => {
  const log = (action: string, details: Record<string, unknown>, entityType: AuditLog['entityType'] = 'USER_ROLE_ASSIGNMENT'): AuditLog => ({
    id: action,
    action,
    entityType,
    entityId: entityType === 'ROLE' ? 'nurse' : 'a9',
    details,
    createdAt: '2026-12-01T09:00:00Z',
    actor: { id: 'me', firstName: 'Test', lastName: 'Admin' },
  });

  it('gives every entry a programme, even when it names no role', () => {
    const written = (module: string, details: Record<string, unknown> = {}) =>
      describeLog({ ...log('CASE_SUBMITTED', details), module }, users, []).programme;
    expect(written('MPDSR')).toBe('MPDSR');
    expect(written('EMONC')).toBe('EmONC');
    expect(written('RBAC', { permissionCode: 'mpdsr.cases.read' })).toBe('MPDSR');
    expect(written('AUTH')).toBe('Platform');
    expect(written('INVITATIONS')).toBe('Platform');
    expect(describeLog(log('USER_PERMISSION_GRANTED', { userId: 'u2' }), users, []).programme).toBe('Platform');
  });

  it('says each change in words, with who and which programme', () => {
    const roles = [reporter, nurse];
    expect(describeLog(log('ROLE_ASSIGNED', { userId: 'u2', roleId: 'rep' }), users, roles)).toMatchObject({
      who: 'Test Admin',
      text: 'Gave Test Reporter 01 the role Facility Reporter',
      programme: 'MPDSR',
    });
    expect(describeLog(log('PERMISSIONS_REPLACED', { granted: ['a', 'b'], revoked: ['c'] }, 'ROLE'), users, roles).text).toBe(
      'Changed the permissions of Facility Head Nurse (2 added, 1 removed)',
    );
    expect(describeLog({ ...log('ROLE_DEACTIVATED', {}, 'ROLE'), actor: null }, users, roles)).toMatchObject({
      who: 'System',
      text: 'Deactivated the role Facility Head Nurse',
    });
  });
});

describe('admin paths', () => {
  it('gives each programme its own pages', () => {
    expect(usersPath('MPDSR')).toBe('/platform/mpdsr/users');
    expect(usersPath('PLATFORM')).toBe('/platform/admins');
    expect(usersPath()).toBe('/platform/users');
    expect(rolesPath('EMONC')).toBe('/platform/emonc/roles');
    expect(rolesPath('PLATFORM')).toBe('/platform/roles');
  });
});

describe('overview charts', () => {
  it('counts accounts by status and leaves out the empty ones', () => {
    const users = [
      user('a', 'One'),
      user('b', 'Two', { status: 'PENDING' }),
      user('c', 'Three'),
    ];
    expect(accountsByStatus(users)).toEqual([
      { group: 'Active', value: 2 },
      { group: 'Invitation waiting', value: 1 },
    ]);
  });

  it('counts people added in each of the last six months', () => {
    const users = [
      user('a', 'One', { createdAt: '2026-12-01T08:00:00Z' }),
      user('b', 'Two', { createdAt: '2026-07-15T08:00:00Z' }),
      user('c', 'Three', { createdAt: '2026-06-30T08:00:00Z' }),
    ];
    const months = addedPerMonth(users, today);
    expect(months.map((point) => point.key)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
    expect(months.map((point) => point.value)).toEqual([1, 0, 0, 0, 0, 1]);
  });
});
