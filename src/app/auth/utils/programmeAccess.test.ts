
import { describe, expect, it } from 'vitest';
import { canOpenProgramme, hasPlatformPermission, isSystemAdmin } from './programmeAccess';
import type { AuthUser } from '../services/authApi';

const base: AuthUser = {
  id: '1',
  firstName: 'Test',
  lastName: 'Mentor 01',
  email: 'test.mentor01@mpdsr.test',
  status: 'ACTIVE',
  mustChangePassword: false,
};

describe('canOpenProgramme', () => {
  it('denies access when programme roles are unknown', () => {
    expect(canOpenProgramme(base, 'MPDSR')).toBe(false);
    expect(canOpenProgramme(base, 'EMONC')).toBe(false);
  });

  it('allows only the programme the user has a role in', () => {
    const mentor: AuthUser = {
      ...base,
      roles: [{ code: 'MENTOR', module: 'EMONC' }],
    };

    expect(canOpenProgramme(mentor, 'EMONC')).toBe(true);
    expect(canOpenProgramme(mentor, 'MPDSR')).toBe(false);
  });

  it('denies programme access to a platform-only administrator', () => {
    const admin: AuthUser = {
      ...base,
      roles: [{ code: 'SYSTEM_ADMIN', module: 'PLATFORM' }],
    };

    expect(canOpenProgramme(admin, 'MPDSR')).toBe(false);
    expect(canOpenProgramme(admin, 'EMONC')).toBe(false);
  });

  it('denies access when there is no signed-in user', () => {
    expect(canOpenProgramme(null, 'MPDSR')).toBe(false);
    expect(canOpenProgramme(null, 'EMONC')).toBe(false);
  });
});

describe('isSystemAdmin', () => {
  it('lets in someone whose platform role can manage users', () => {
    expect(isSystemAdmin({ ...base, roles: [], platformPermissions: ['platform.users.read'] })).toBe(true);
  });

  it('lets in the System Administrator', () => {
    expect(isSystemAdmin({ ...base, roles: [{ code: 'SYSTEM_ADMIN', module: 'PLATFORM' }] })).toBe(true);
  });

  it('keeps out a programme user such as an EmONC Mentor', () => {
    expect(isSystemAdmin({ ...base, roles: [{ code: 'MENTOR', module: 'EMONC' }], platformPermissions: [] })).toBe(false);
  });

  it('keeps out someone whose access is not known yet', () => {
    expect(isSystemAdmin(base)).toBe(false);
    expect(isSystemAdmin(null)).toBe(false);
  });
});

describe('hasPlatformPermission', () => {
  it('checks the platform permissions, and says no when they are unknown', () => {
    const admin = { ...base, platformPermissions: ['platform.audit_logs.read'] };
    expect(hasPlatformPermission(admin, 'platform.audit_logs.read')).toBe(true);
    expect(hasPlatformPermission(admin, 'platform.users.create')).toBe(false);
    expect(hasPlatformPermission(base, 'platform.audit_logs.read')).toBe(false);
    expect(hasPlatformPermission(null, 'platform.audit_logs.read')).toBe(false);
  });
});
