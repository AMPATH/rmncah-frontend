import { describe, expect, it } from 'vitest';
import { WITHOUT_PLACE_ID, backendPlaceId, chosenPlace, mpdsrPlaces, userAt } from './backendIdentity';
import type { AuthUser } from '../../../app/auth/services/authApi';

const coordinator: AuthUser = {
  id: 'u9',
  firstName: 'Test',
  lastName: 'PCN Coordinator',
  email: 'test.pcn@mpdsr.test',
  status: 'ACTIVE',
  mustChangePassword: false,
  places: [],
  withoutPlace: {
    roles: [{ code: 'PCN_COORDINATOR', module: 'MPDSR', name: 'PCN Coordinator' }],
    permissions: ['mpdsr.recommendations.reassign'],
  },
};

describe('MPDSR roles held without a place', () => {
  it('lets a PCN Coordinator with no place into MPDSR', () => {
    const [place] = mpdsrPlaces(coordinator);
    expect(place.organizationAssignmentId).toBe(WITHOUT_PLACE_ID);
    const user = userAt(coordinator, place);
    expect(user.role).toBe('PCN_COORDINATOR');
    expect(user.roleName).toBe('PCN Coordinator');
    expect(user.permissions).toEqual(['mpdsr.recommendations.reassign']);
  });

  it('sends no place to the backend while working without a place', () => {
    const [place] = mpdsrPlaces(coordinator);
    expect(backendPlaceId(place)).toBe('');
  });

  it('lists real places first and keeps a chosen real place', () => {
    const both: AuthUser = {
      ...coordinator,
      places: [
        {
          organizationAssignmentId: 'oa-facility',
          level: 'FACILITY',
          place: { id: 'f1', name: 'TEST Uasin Gishu Facility 10' },
          roles: [{ code: 'FACILITY_REPORTER', module: 'MPDSR' }],
          permissions: [],
        },
      ],
    };
    const places = mpdsrPlaces(both);
    expect(places.map((place) => place.organizationAssignmentId)).toEqual(['oa-facility', WITHOUT_PLACE_ID]);
    expect(chosenPlace(places, '')?.organizationAssignmentId).toBe('oa-facility');
    expect(backendPlaceId(chosenPlace(places, 'oa-facility'))).toBe('oa-facility');
  });

  it('ignores roles without a place from other programmes', () => {
    const emoncOnly: AuthUser = { ...coordinator, withoutPlace: { roles: [{ code: 'X', module: 'EMONC' }], permissions: [] } };
    expect(mpdsrPlaces(emoncOnly)).toEqual([]);
  });
});
