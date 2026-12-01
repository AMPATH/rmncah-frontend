import { describe, expect, it } from 'vitest';
import { makeUser } from '../../../test/fixtures';
import { countyOfPlace, peopleInIssueCounty, responsiblePeople } from './responsiblePeople';
import type { Location } from '../../../auth/locations';

const locations: Location[] = [
  { id: 'l1', name: 'Uasin Gishu County', type: 'county', parent: '' },
  { id: 'l2', name: 'Turbo Sub-county', type: 'sub-county', parent: 'Uasin Gishu County' },
  { id: 'l3', name: 'Soy Sub-county', type: 'sub-county', parent: 'Uasin Gishu County' },
  { id: 'l4', name: 'Turbo Health Centre', type: 'facility', parent: 'Turbo Sub-county' },
  { id: 'l5', name: 'Trans Nzoia County', type: 'county', parent: '' },
  { id: 'l6', name: 'Saboti Sub-county', type: 'sub-county', parent: 'Trans Nzoia County' },
];

const users = [
  makeUser({ id: 'a', fullName: 'Turbo Coordinator', level: 'sub-county', assignedLocations: ['Turbo Sub-county'] }),
  makeUser({ id: 'b', fullName: 'Soy Coordinator', level: 'sub-county', assignedLocations: ['Soy Sub-county'] }),
  makeUser({ id: 'c', fullName: 'Saboti Coordinator', level: 'sub-county', assignedLocations: ['Saboti Sub-county'] }),
  makeUser({ id: 'd', fullName: 'Uasin Gishu Lead', level: 'county', assignedLocations: ['Uasin Gishu County'] }),
  makeUser({ id: 'e', fullName: 'Trans Nzoia Lead', level: 'county', assignedLocations: ['Trans Nzoia County'] }),
];
const ids = (list: { id: string }[]) => list.map((user) => user.id);

describe('responsiblePeople', () => {
  it('finds the county of the place where the issue was logged', () => {
    expect(countyOfPlace('Turbo Health Centre', locations)).toBe('Uasin Gishu County');
  });

  it('lists every sub-county person in the issue county, and no one from other counties', () => {
    expect(ids(responsiblePeople(users, locations, 'Turbo Health Centre', 'sub-county'))).toEqual(['b', 'a']);
  });

  it('lists only the county people of the issue county', () => {
    expect(ids(responsiblePeople(users, locations, 'Turbo Health Centre', 'county'))).toEqual(['d']);
  });

  it('lists everyone in the issue county at any level for a reassign, leaving out other counties and admins', () => {
    const withAdmin = [...users, makeUser({ id: 'f', fullName: 'Admin', role: 'SYSTEM_ADMIN', level: 'county', assignedLocations: [] })];
    expect(ids(peopleInIssueCounty(withAdmin, locations, 'Turbo Health Centre'))).toEqual(['b', 'a', 'd']);
  });

  it('leaves out people who are deactivated', () => {
    const withInactive = users.map((user) => (user.id === 'b' ? { ...user, active: false } : user));
    expect(ids(responsiblePeople(withInactive, locations, 'Turbo Health Centre', 'sub-county'))).toEqual(['a']);
  });
});
