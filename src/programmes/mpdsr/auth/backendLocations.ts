import { backendRequest } from '../../../app/auth/services/authApi';
import type { Location } from './locations';

// The backend keeps places in separate lists linked by ID. MPDSR's screens work on one list
// of places, each pointing at its parent by name; these turn one into the other so MPDSR can
// read its places from the backend. PCNs are optional: the backend may not have them.
export interface PlaceLists {
  counties: { id: string; name: string }[];
  subCounties: { id: string; name: string; countyId: string }[];
  pcns?: { id: string; name: string; subCountyId: string }[];
  facilities: { id: string; name: string; subCountyId: string; pcnId?: string | null }[];
  communityUnits: { id: string; name: string; facilityId: string }[];
}

export interface PlaceTree {
  locations: Location[];
  // Places whose parent is not in the lists; left out of the tree.
  orphans: string[];
  // Names used by more than one place. MPDSR links places by name, so these are ambiguous.
  duplicateNames: string[];
}

export function buildPlaceTree(lists: PlaceLists): PlaceTree {
  const nameOf = new Map<string, string>();
  const locations: Location[] = [];
  const orphans: string[] = [];

  function add(id: string, name: string, type: Location['type'], parentId: string | null) {
    const parent = parentId === null ? '' : nameOf.get(parentId);
    if (parent === undefined) {
      orphans.push(name);
      return;
    }
    nameOf.set(id, name);
    locations.push({ id, name, type, parent });
  }

  lists.counties.forEach((county) => add(county.id, county.name, 'county', null));
  lists.subCounties.forEach((item) => add(item.id, item.name, 'sub-county', item.countyId));
  (lists.pcns ?? []).forEach((pcn) => add(pcn.id, pcn.name, 'pcn', pcn.subCountyId));
  lists.facilities.forEach((facility) => {
    const inPcn = facility.pcnId && nameOf.has(facility.pcnId) ? facility.pcnId : null;
    add(facility.id, facility.name, 'facility', inPcn ?? facility.subCountyId);
  });
  lists.communityUnits.forEach((unit) => add(unit.id, unit.name, 'community-unit', unit.facilityId));

  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const location of locations) {
    if (seen.has(location.name)) duplicates.add(location.name);
    seen.add(location.name);
  }

  return { locations, orphans, duplicateNames: [...duplicates] };
}

// Reads every page of a backend list.
async function listAll<T>(path: string): Promise<T[]> {
  const pageOf = (page: number) => backendRequest<T[]>(`${path}?page=${page}&limit=100`);
  const first = await pageOf(1);
  const totalPages = first.meta?.totalPages ?? 1;
  const rest = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => pageOf(index + 2)));
  return [first, ...rest].flatMap((reply) => reply.data ?? []);
}

// Every place from the backend as one MPDSR tree. Not used by the screens yet.
export async function getBackendPlaceTree(): Promise<PlaceTree> {
  const [counties, subCounties, facilities, communityUnits] = await Promise.all([
    listAll<PlaceLists['counties'][number]>('/counties'),
    listAll<PlaceLists['subCounties'][number]>('/sub-counties'),
    listAll<PlaceLists['facilities'][number]>('/facilities'),
    listAll<PlaceLists['communityUnits'][number]>('/community-units'),
  ]);
  return buildPlaceTree({ counties, subCounties, facilities, communityUnits });
}
