import { beforeEach, describe, expect, it, vi } from 'vitest';

const backendRequest = vi.fn();
vi.mock('../auth/services/authApi', () => ({ backendRequest: (path: string, init?: RequestInit) => backendRequest(path, init) }));

import { assignRole, currentEntry, listRoles, saveEscalation, setRoleActive, updateRole, type BackendRole, type EscalationEntry, type OrgAssignment, type RoleAssignment } from './services/platformApi';
import { describeHeld, heldRoles, levelOfRole } from './utils/roleRules';
import { filterRows, noFilters, type UserRow } from './utils/userFilters';

const reporter: BackendRole = { id: 'r1', code: 'FACILITY_REPORTER', name: 'Facility Reporter', description: null, module: 'MPDSR' };
const mentor: BackendRole = { id: 'r2', code: 'MENTOR', name: 'Mentor', description: null, module: 'EMONC' };

const org = (over: Partial<OrgAssignment> = {}): OrgAssignment => ({
  id: 'o1',
  userId: 'u1',
  level: 'FACILITY',
  countyId: null,
  subCountyId: null,
  facilityId: 'f1',
  communityUnitId: null,
  startDate: '2026-01-01',
  endDate: null,
  facility: { id: 'f1', name: 'Huruma SCH' },
  ...over,
});

const roleAssignment = (over: Partial<RoleAssignment> = {}): RoleAssignment => ({
  id: 'a1',
  userId: 'u1',
  roleId: 'r1',
  organizationAssignmentId: 'o1',
  assignedAt: '2026-01-01',
  expiresAt: null,
  revokedAt: null,
  ...over,
});

beforeEach(() => {
  backendRequest.mockReset();
});

describe('heldRoles', () => {
  it('keeps current roles with their place, and drops revoked and expired ones', () => {
    const held = heldRoles(
      [roleAssignment(), roleAssignment({ id: 'a2', revokedAt: '2026-02-01' }), roleAssignment({ id: 'a3', expiresAt: '2026-01-05' })],
      [reporter],
      [org()],
      new Date('2026-03-01'),
    );
    expect(held).toHaveLength(1);
    expect(describeHeld(held[0])).toBe('Facility Reporter at Huruma SCH');
  });

  it('names a programme-wide role on its own', () => {
    const held = heldRoles([roleAssignment({ roleId: 'r2', organizationAssignmentId: null })], [mentor], []);
    expect(describeHeld(held[0])).toBe('Mentor');
  });
});

describe('levelOfRole', () => {
  it('knows the place each role covers', () => {
    expect(levelOfRole('CHP')).toBe('COMMUNITY');
    expect(levelOfRole('CHA')).toBe('COMMUNITY');
    expect(levelOfRole('PCN_COORDINATOR')).toBe('FACILITY');
    expect(levelOfRole('PROGRAM_LEAD')).toBe('COUNTY');
    expect(levelOfRole('SYSTEM_ADMIN')).toBeNull();
  });
});

describe('filterRows', () => {
  const rows: UserRow[] = [
    {
      user: { id: 'u1', firstName: 'Test', lastName: 'Reporter 01', email: 'r1@test.org', phoneNumber: null, cadreId: null, status: 'ACTIVE', mustChangePassword: false, lastLoginAt: null, createdAt: '', updatedAt: '' },
      roles: heldRoles([roleAssignment()], [reporter], [org()]),
    },
    {
      user: { id: 'u2', firstName: 'Test', lastName: 'Mentor 01', email: 'm1@test.org', phoneNumber: '0700', cadreId: null, status: 'PENDING', mustChangePassword: true, lastLoginAt: null, createdAt: '', updatedAt: '' },
      roles: [],
    },
  ];

  it('filters by search, programme and status', () => {
    expect(filterRows(rows, { ...noFilters, search: 'mentor' }).map((row) => row.user.id)).toEqual(['u2']);
    expect(filterRows(rows, { ...noFilters, search: '0700' }).map((row) => row.user.id)).toEqual(['u2']);
    expect(filterRows(rows, { ...noFilters, module: 'MPDSR' }).map((row) => row.user.id)).toEqual(['u1']);
    expect(filterRows(rows, { ...noFilters, status: 'PENDING' }).map((row) => row.user.id)).toEqual(['u2']);
  });
});

describe('listRoles', () => {
  it('asks for each programme and merges them', async () => {
    backendRequest.mockImplementation((path: string) => Promise.resolve({ data: path.endsWith('MPDSR') ? [reporter] : [] }));
    expect(await listRoles()).toEqual([reporter]);
    expect(backendRequest).toHaveBeenCalledWith('/roles?module=EMONC', undefined);
  });
});

describe('assignRole', () => {
  it('reuses an active assignment at the same place', async () => {
    backendRequest.mockImplementation((path: string) => Promise.resolve({ data: path.startsWith('/user-organization-assignments/user/') ? [org()] : {} }));
    await assignRole('u1', 'r1', { level: 'FACILITY', id: 'f1' });
    expect(backendRequest).toHaveBeenCalledTimes(2);
    const [, init] = backendRequest.mock.calls[1];
    expect(JSON.parse(init.body)).toEqual({ userId: 'u1', roleId: 'r1', organizationAssignmentId: 'o1' });
  });

  it('creates the place assignment first when there is none', async () => {
    backendRequest.mockImplementation((path: string, init?: RequestInit) => {
      if (path.startsWith('/user-organization-assignments/user/')) return Promise.resolve({ data: [] });
      if (path === '/user-organization-assignments' && init?.method === 'POST') return Promise.resolve({ data: org({ id: 'o9' }) });
      return Promise.resolve({ data: {} });
    });
    await assignRole('u1', 'r1', { level: 'FACILITY', id: 'f1' });
    expect(JSON.parse(backendRequest.mock.calls[1][1].body)).toEqual({ userId: 'u1', level: 'FACILITY', facilityId: 'f1' });
    expect(JSON.parse(backendRequest.mock.calls[2][1].body)).toEqual({ userId: 'u1', roleId: 'r1', organizationAssignmentId: 'o9' });
  });

  it('gives a programme-wide role without a place', async () => {
    backendRequest.mockResolvedValue({ data: {} });
    await assignRole('u1', 'r2', null);
    expect(backendRequest).toHaveBeenCalledTimes(1);
    expect(JSON.parse(backendRequest.mock.calls[0][1].body)).toEqual({ userId: 'u1', roleId: 'r2' });
  });
});

describe('saving roles', () => {
  const nurse: BackendRole = { ...reporter, id: 'r9', code: 'NURSE', name: 'Nurse', scopeType: 'ORGANIZATION', organizationLevel: 'FACILITY' };

  it('saves details and permissions in one call, found by code', async () => {
    backendRequest.mockResolvedValue({ data: nurse });
    await updateRole(nurse, {
      name: 'Nurse ',
      description: '',
      module: 'MPDSR',
      scopeType: 'ORGANIZATION',
      organizationLevel: 'FACILITY',
      permissionIds: ['p1'],
    });
    expect(backendRequest).toHaveBeenCalledTimes(1);
    const [path, init] = backendRequest.mock.calls[0];
    expect(path).toBe('/roles/NURSE');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ name: 'Nurse', description: null, permissionIds: ['p1'] });
  });

  it('turns a role off and on with its own routes', async () => {
    backendRequest.mockResolvedValue({ data: nurse });
    await setRoleActive(nurse, false);
    await setRoleActive(nurse, true);
    expect(backendRequest.mock.calls.map(([path, init]) => `${init.method} ${path}`)).toEqual([
      'PATCH /roles/NURSE/deactivate',
      'PATCH /roles/NURSE/activate',
    ]);
  });
});

describe('escalation matrix', () => {
  const entry = (id: string, facilityId: string, activeTo: string | null): EscalationEntry => ({
    id,
    facilityId,
    escalateToUserId: 'pcn1',
    acceptanceDays: 3,
    activeFrom: '2026-12-01',
    activeTo,
  });

  it('finds the entry in force for a facility, not an ended one', () => {
    const entries = [entry('old', 'f1', '2026-11-30'), entry('now', 'f1', null), entry('other', 'f2', null)];
    expect(currentEntry(entries, 'f1')?.id).toBe('now');
    expect(currentEntry(entries, 'f3')).toBeUndefined();
  });

  it('adds a facility that has no entry, and changes one that has', async () => {
    backendRequest.mockResolvedValue({ data: {} });
    await saveEscalation(undefined, { facilityId: 'f1', escalateToUserId: 'pcn1', acceptanceDays: 5 });
    await saveEscalation(entry('now', 'f1', null), { facilityId: 'f1', escalateToUserId: 'pcn2', acceptanceDays: 4 });
    const [[createPath, create], [updatePath, update]] = backendRequest.mock.calls;
    expect(`${create.method} ${createPath}`).toBe('POST /escalation-matrix');
    expect(JSON.parse(create.body)).toEqual({ facilityId: 'f1', escalateToUserId: 'pcn1', acceptanceDays: 5 });
    expect(`${update.method} ${updatePath}`).toBe('PATCH /escalation-matrix/now');
    expect(JSON.parse(update.body)).toEqual({ escalateToUserId: 'pcn2', acceptanceDays: 4 });
  });
});
