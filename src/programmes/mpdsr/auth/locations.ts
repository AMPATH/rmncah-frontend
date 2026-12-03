
// A PCN (primary care network) sits between a sub-county and its facilities.
export type LocationType = 'county' | 'sub-county' | 'pcn' | 'facility' | 'community-unit';

export const placeTypeLabels: Record<LocationType, string> = {
  county: 'County',
  'sub-county': 'Sub-county',
  pcn: 'PCN',
  facility: 'Facility',
  'community-unit': 'Community unit',
};

// Order for lists of places, from the widest down.
export const placeTypeOrder: LocationType[] = ['county', 'sub-county', 'pcn', 'facility', 'community-unit'];

export interface Location {
  id: string;
  name: string;
  type: LocationType;
  
  parent: string;
}

export function placesWithin(names: string[], locations: Location[]): Set<string> {
  const result = new Set(names);
  let added = true;
  
  while (added) {
    added = false;
    for (const location of locations) {
      if (result.has(location.parent) && !result.has(location.name)) {
        result.add(location.name);
        added = true;
      }
    }
  }
  return result;
}

export function placesAbove(name: string, locations: Location[]): Location[] {
  const chain: Location[] = [];
  let current = locations.find((location) => location.name === name);
  while (current && current.parent) {
    const parent = locations.find((location) => location.name === current?.parent);
    if (!parent) break;
    chain.push(parent);
    current = parent;
  }
  return chain;
}
