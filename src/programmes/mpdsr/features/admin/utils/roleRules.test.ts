import { describe, expect, it } from 'vitest';
import { parentTypesOf, placeTypeForRole } from './roleRules';
import { placesAbove, placesWithin, type Location } from '../../../auth/locations';

const locations: Location[] = [
  { id: 'l1', name: 'Uasin Gishu County', type: 'county', parent: '' },
  { id: 'l2', name: 'Kapseret Sub-county', type: 'sub-county', parent: 'Uasin Gishu County' },
  { id: 'l3', name: 'Kapseret PCN', type: 'pcn', parent: 'Kapseret Sub-county' },
  { id: 'l4', name: 'Huruma Sub-County Hospital', type: 'facility', parent: 'Kapseret PCN' },
  { id: 'l5', name: 'Kapseret Community Unit 1', type: 'community-unit', parent: 'Huruma Sub-County Hospital' },
  { id: 'l6', name: 'Soy Health Centre', type: 'facility', parent: 'Kapseret Sub-county' },
];

describe('PCN level', () => {
  it('assigns PCN coordinators to a PCN and others to their usual place type', () => {
    expect(placeTypeForRole('PCN_COORDINATOR')).toBe('pcn');
    expect(placeTypeForRole('SUBCOUNTY_COORDINATOR')).toBe('sub-county');
    expect(placeTypeForRole('FACILITY_CHAIR')).toBe('facility');
    expect(placeTypeForRole('CHP')).toBe('community-unit');
  });

  it('lets a facility sit in a PCN or straight in a sub-county', () => {
    expect(parentTypesOf.pcn).toEqual(['sub-county']);
    expect(parentTypesOf.facility).toEqual(['pcn', 'sub-county']);
  });

  it('gives a PCN coordinator the facilities and community units in their PCN only', () => {
    const scope = placesWithin(['Kapseret PCN'], locations);
    expect(scope.has('Huruma Sub-County Hospital')).toBe(true);
    expect(scope.has('Kapseret Community Unit 1')).toBe(true);
    expect(scope.has('Soy Health Centre')).toBe(false);
  });

  it('still finds the sub-county and county above a facility in a PCN', () => {
    const above = placesAbove('Huruma Sub-County Hospital', locations).map((location) => location.name);
    expect(above).toEqual(['Kapseret PCN', 'Kapseret Sub-county', 'Uasin Gishu County']);
    expect(placesWithin(['Kapseret Sub-county'], locations).has('Huruma Sub-County Hospital')).toBe(true);
  });
});
