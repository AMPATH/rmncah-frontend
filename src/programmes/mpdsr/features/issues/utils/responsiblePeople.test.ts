import { describe, expect, it } from 'vitest';
import { countyOfPlace } from './responsiblePeople';
import type { Location } from '../../../auth/locations';

const locations: Location[] = [
  { id: 'l1', name: 'Uasin Gishu County', type: 'county', parent: '' },
  { id: 'l2', name: 'Turbo Sub-county', type: 'sub-county', parent: 'Uasin Gishu County' },
  { id: 'l3', name: 'Soy Sub-county', type: 'sub-county', parent: 'Uasin Gishu County' },
  { id: 'l4', name: 'Turbo Health Centre', type: 'facility', parent: 'Turbo Sub-county' },
  { id: 'l5', name: 'Trans Nzoia County', type: 'county', parent: '' },
  { id: 'l6', name: 'Saboti Sub-county', type: 'sub-county', parent: 'Trans Nzoia County' },
];

describe('countyOfPlace', () => {
  it('finds the county of the place where the issue was logged', () => {
    expect(countyOfPlace('Turbo Health Centre', locations)).toBe('Uasin Gishu County');
  });
});
