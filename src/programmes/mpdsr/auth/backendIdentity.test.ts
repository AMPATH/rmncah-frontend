import { describe, expect, it } from 'vitest';
import { chosenPlace, mpdsrPlaces, mpdsrRoleOf, userAt } from './backendIdentity';
import type { AuthUser } from '../../../app/auth/services/authApi';

const person: AuthUser = {
  id: 'u1',
  firstName: 'Test',
  lastName: 'Reporter 01',
  email: 'test.reporter01@mpdsr.test',
  status: 'ACTIVE',
  mustChangePassword: false,
  places: [
    {
      organizationAssignmentId: 'oa-facility',
      level: 'FACILITY',
      place: { id: 'f1', name: 'TEST Uasin Gishu Facility 01' },
      roles: [
        { code: 'MENTOR', module: 'EMONC' },
        { code: 'FACILITY_REPORTER', module: 'MPDSR' },
      ],
      permissions: [],
    },
    {
      organizationAssignmentId: 'oa-unit',
      level: 'COMMUNITY',
      place: { id: 'cu1', name: 'TEST Community Unit 01' },
      roles: [{ code: 'CHA', module: 'MPDSR' }],
      permissions: [],
    },
    {
      organizationAssignmentId: 'oa-emonc',
      level: 'COUNTY',
      place: { id: 'c1', name: 'Uasin Gishu' },
      roles: [{ code: 'COUNTY_MENTOR_RH', module: 'EMONC' }],
      permissions: [],
    },
  ],
};

describe('backend identity', () => {
  it('maps the backend community role to MPDSR', () => {
    expect(mpdsrRoleOf('CHA')).toBe('CHP');
    expect(mpdsrRoleOf('FACILITY_IN_CHARGE')).toBe('FACILITY_IN_CHARGE');
    expect(mpdsrRoleOf('MENTOR')).toBeNull();
  });

  it('lists only the places with an MPDSR role', () => {
    expect(mpdsrPlaces(person)).toEqual([
      {
        organizationAssignmentId: 'oa-facility',
        placeName: 'TEST Uasin Gishu Facility 01',
        level: 'facility',
        role: 'FACILITY_REPORTER',
        roleName: 'FACILITY_REPORTER',
        permissions: [],
      },
      {
        organizationAssignmentId: 'oa-unit',
        placeName: 'TEST Community Unit 01',
        level: 'community',
        role: 'CHP',
        roleName: 'CHA',
        permissions: [],
      },
    ]);
  });

  it('builds the MPDSR user for the chosen place', () => {
    const [facility] = mpdsrPlaces(person);
    expect(userAt(person, facility)).toMatchObject({
      id: 'u1',
      fullName: 'Test Reporter 01',
      role: 'FACILITY_REPORTER',
      level: 'facility',
      assignedLocations: ['TEST Uasin Gishu Facility 01'],
    });
  });

  it('keeps the place chosen before, or falls back to the first', () => {
    const places = mpdsrPlaces(person);
    expect(chosenPlace(places, 'oa-unit')?.role).toBe('CHP');
    expect(chosenPlace(places, 'gone')?.organizationAssignmentId).toBe('oa-facility');
    expect(chosenPlace([], '')).toBeNull();
  });
});

describe('roles an administrator created', () => {
  const nurse: AuthUser = {
    ...person,
    places: [
      {
        organizationAssignmentId: 'oa-nurse',
        level: 'FACILITY',
        place: { id: 'f2', name: 'TEST Facility 02' },
        roles: [{ code: 'FACILITY_HEAD_NURSE', module: 'MPDSR', name: 'Facility Head Nurse' }],
        permissions: ['mpdsr.cases.create', 'mpdsr.cases.read'],
      },
    ],
  };

  it('lists the place, named after the role, with its permissions', () => {
    const [place] = mpdsrPlaces(nurse);
    expect(place).toMatchObject({ organizationAssignmentId: 'oa-nurse', level: 'facility', roleName: 'Facility Head Nurse' });
    expect(userAt(nurse, place)).toMatchObject({ roleName: 'Facility Head Nurse', permissions: ['mpdsr.cases.create', 'mpdsr.cases.read'] });
  });

  it('gives built-in roles their permissions the same way', () => {
    expect(userAt(person, mpdsrPlaces(person)[0]).permissions).toEqual([]);
  });
});
