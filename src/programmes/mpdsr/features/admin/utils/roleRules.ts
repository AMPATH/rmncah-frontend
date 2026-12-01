import type { Role } from '../../../auth/permissions';
import type { LocationType } from '../../../auth/locations';
import type { Level } from '../../issues/types/issue.types';

export const roleLevels: Record<Role, Level> = {
  SYSTEM_ADMIN: 'county',
  CHP: 'community',
  FACILITY_REPORTER: 'facility',
  FACILITY_CHAIR: 'facility',
  FACILITY_IN_CHARGE: 'facility',
  PCN_COORDINATOR: 'sub-county',
  SUBCOUNTY_COORDINATOR: 'sub-county',
  COUNTY_SURVEILLANCE_LEAD: 'county',
};

export const placeTypeForLevel: Record<Level, LocationType> = {
  community: 'community-unit',
  facility: 'facility',
  'sub-county': 'sub-county',
  county: 'county',
};

// The kind of place each role is assigned to. A PCN coordinator works at PCN level but
// recommendations they hold sit at sub-county level, so the role's place type is set apart.
export function placeTypeForRole(role: Role): LocationType {
  return role === 'PCN_COORDINATOR' ? 'pcn' : placeTypeForLevel[roleLevels[role]];
}

export function roleNeedsPlaces(role: Role | ''): boolean {
  return role !== '' && role !== 'SYSTEM_ADMIN';
}

// What a new place can belong to. A facility sits in a PCN, or straight in a sub-county when it has no PCN.
export const parentTypesOf: Record<LocationType, LocationType[]> = {
  county: [],
  'sub-county': ['county'],
  pcn: ['sub-county'],
  facility: ['pcn', 'sub-county'],
  'community-unit': ['facility'],
};

export const placeTypeLabels: Record<LocationType, string> = {
  county: 'County',
  'sub-county': 'Sub-county',
  pcn: 'PCN',
  facility: 'Facility',
  'community-unit': 'Community unit',
};

// Order for lists of places, from the widest down.
export const placeTypeOrder: LocationType[] = ['county', 'sub-county', 'pcn', 'facility', 'community-unit'];
