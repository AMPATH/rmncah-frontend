import { describe, expect, it } from 'vitest';
import { makeUser } from '../../../test/fixtures';
import { countiesOf, filterUsers, noUserFilters } from './userFilters';
import type { Location } from '../../../auth/locations';

const locations: Location[] = [
  { id: 'l1', name: 'Uasin Gishu County', type: 'county', parent: '' },
  { id: 'l2', name: 'Kapseret Sub-county', type: 'sub-county', parent: 'Uasin Gishu County' },
  { id: 'l3', name: 'Kapseret PCN', type: 'pcn', parent: 'Kapseret Sub-county' },
  { id: 'l4', name: 'Huruma Sub-County Hospital', type: 'facility', parent: 'Kapseret PCN' },
  { id: 'l5', name: 'Trans Nzoia County', type: 'county', parent: '' },
  { id: 'l6', name: 'Kitale County Referral Hospital', type: 'facility', parent: 'Trans Nzoia County' },
];

const users = [
  makeUser({ id: 'a', fullName: 'Test Chair 01', role: 'FACILITY_CHAIR', email: 'test.chair01@mpdsr.test', assignedLocations: ['Huruma Sub-County Hospital'] }),
  makeUser({ id: 'b', fullName: 'Test PCN Coordinator 01', role: 'PCN_COORDINATOR', assignedLocations: ['Kapseret PCN'] }),
  makeUser({ id: 'c', fullName: 'Test Chair 05', role: 'FACILITY_CHAIR', assignedLocations: ['Kitale County Referral Hospital'], active: false }),
  makeUser({ id: 'd', fullName: 'Test Reporter 09', role: 'FACILITY_REPORTER', assignedLocations: ['Kitale County Referral Hospital'], deleted: true }),
];
const ids = (list: { id: string }[]) => list.map((user) => user.id);

describe('user filters', () => {
  it('hides deleted users by default', () => {
    expect(ids(filterUsers(users, noUserFilters, locations))).toEqual(['a', 'b', 'c']);
  });

  it('filters by role, county and status together', () => {
    expect(ids(filterUsers(users, { ...noUserFilters, role: 'FACILITY_CHAIR' }, locations))).toEqual(['a', 'c']);
    expect(ids(filterUsers(users, { ...noUserFilters, county: 'Uasin Gishu County' }, locations))).toEqual(['a', 'b']);
    expect(ids(filterUsers(users, { ...noUserFilters, status: 'deactivated' }, locations))).toEqual(['c']);
    expect(ids(filterUsers(users, { ...noUserFilters, status: 'deleted' }, locations))).toEqual(['d']);
    expect(ids(filterUsers(users, { ...noUserFilters, status: 'all', county: 'Trans Nzoia County' }, locations))).toEqual(['c', 'd']);
  });

  it('searches names, emails and locations', () => {
    expect(ids(filterUsers(users, { ...noUserFilters, search: 'chair01@' }, locations))).toEqual(['a']);
    expect(ids(filterUsers(users, { ...noUserFilters, search: 'kapseret' }, locations))).toEqual(['b']);
  });

  it('finds the county of a user through a PCN', () => {
    expect(countiesOf(users[1], locations)).toEqual(['Uasin Gishu County']);
  });
});
