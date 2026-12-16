import { backendRequest } from '../../../app/auth/services/authApi';
import type { Location } from './locations';
import { getWorkingPlaceId } from '../api/workingPlace';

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
  // Why some lists couldn't be loaded; the person's own places stand in for them.
  problem?: unknown;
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
async function listAll<T>(path: string, init: RequestInit = {}): Promise<T[]> {
  const pageOf = (page: number) => backendRequest<T[]>(`${path}?page=${page}&limit=100`, init);
  const first = await pageOf(1);
  const totalPages = first.meta?.totalPages ?? 1;
  const rest = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => pageOf(index + 2)));
  return [first, ...rest].flatMap((reply) => reply.data ?? []);
}

// The places the signed-in person works at, from their sign-in. Set by the MPDSR setup, and used
// when a place list can't be loaded, so MPDSR still works at the person's own places.
let ownPlaces: Location[] = [];

export function setOwnPlaces(places: Location[]) {
  ownPlaces = places;
}

// Every place from the backend as one MPDSR tree. A list that fails (say a 403) doesn't stop the
// rest: the tree is built from the lists that loaded, the person's own places are added, and the
// reason is kept in problem. Only when nothing at all can be shown does it fail.
export async function getBackendPlaceTree(): Promise<PlaceTree> {
  // The MPDSR lists are answered for the place the person works at, so they must say which.
  const place = getWorkingPlaceId();
  const atMyPlace: RequestInit = place ? { headers: { 'x-organization-assignment-id': place } } : {};
  const results = await Promise.allSettled([
    listAll<PlaceLists['counties'][number]>('/counties'),
    listAll<PlaceLists['subCounties'][number]>('/sub-counties'),
    listAll<PlaceLists['facilities'][number]>('/facilities/mpdsr', atMyPlace),
    listAll<PlaceLists['communityUnits'][number]>('/community-units/mpdsr', atMyPlace),
  ]);
  const failure = results.find((result) => result.status === 'rejected');
  const valueOf = <T,>(result: PromiseSettledResult<T[]>): T[] => (result.status === 'fulfilled' ? result.value : []);
  const [counties, subCounties, facilities, communityUnits] = results;
  const tree = buildPlaceTree({
    counties: valueOf(counties),
    subCounties: valueOf(subCounties),
    facilities: valueOf(facilities),
    communityUnits: valueOf(communityUnits),
  });
  if (!failure) return tree;
  if (ownPlaces.length === 0) throw failure.reason;
  const known = new Set(tree.locations.map((location) => location.id));
  return {
    ...tree,
    locations: [...tree.locations, ...ownPlaces.filter((own) => !known.has(own.id))],
    problem: failure.reason,
  };
}
