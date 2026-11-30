import { describe, expect, it } from 'vitest';
import { buildPlaceTree } from './backendLocations';
import { placesWithin } from './locations';

const lists = {
  counties: [{ id: 'c1', name: 'Uasin Gishu' }],
  subCounties: [{ id: 's1', name: 'Kapseret', countyId: 'c1' }],
  pcns: [{ id: 'p1', name: 'Kapseret PCN', subCountyId: 's1' }],
  facilities: [
    { id: 'f1', name: 'Huruma SCH', subCountyId: 's1', pcnId: 'p1' },
    { id: 'f2', name: 'Kapseret HC', subCountyId: 's1' },
  ],
  communityUnits: [{ id: 'u1', name: 'Kapsoya CU', facilityId: 'f2' }],
};

describe('buildPlaceTree', () => {
  it('joins the backend lists into one tree linked by name', () => {
    const tree = buildPlaceTree(lists);
    expect(tree.locations).toEqual([
      { id: 'c1', name: 'Uasin Gishu', type: 'county', parent: '' },
      { id: 's1', name: 'Kapseret', type: 'sub-county', parent: 'Uasin Gishu' },
      { id: 'p1', name: 'Kapseret PCN', type: 'pcn', parent: 'Kapseret' },
      { id: 'f1', name: 'Huruma SCH', type: 'facility', parent: 'Kapseret PCN' },
      { id: 'f2', name: 'Kapseret HC', type: 'facility', parent: 'Kapseret' },
      { id: 'u1', name: 'Kapsoya CU', type: 'community-unit', parent: 'Kapseret HC' },
    ]);
    expect(tree.orphans).toEqual([]);
    expect(tree.duplicateNames).toEqual([]);
    expect(placesWithin(['Kapseret'], tree.locations).has('Kapsoya CU')).toBe(true);
  });

  it('puts facilities under the sub-county when there are no PCNs', () => {
    const tree = buildPlaceTree({ ...lists, pcns: undefined });
    expect(tree.locations.find((place) => place.id === 'f1')?.parent).toBe('Kapseret');
  });

  it('reports places whose parent is missing, and names used twice', () => {
    const tree = buildPlaceTree({
      ...lists,
      facilities: [...lists.facilities, { id: 'f3', name: 'Lost HC', subCountyId: 'nowhere' }],
      communityUnits: [...lists.communityUnits, { id: 'u2', name: 'Kapseret', facilityId: 'f2' }],
    });
    expect(tree.orphans).toEqual(['Lost HC']);
    expect(tree.duplicateNames).toEqual(['Kapseret']);
  });
});
