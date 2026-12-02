
import { describe, expect, it } from 'vitest';
import { canOpenProgramme } from './programmeAccess';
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
