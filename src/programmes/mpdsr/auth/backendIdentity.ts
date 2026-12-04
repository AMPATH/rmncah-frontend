import type { AuthPlace, AuthUser, PlaceLevel } from '../../../app/auth/services/authApi';
import type { Level, User } from '../features/issues/types/issue.types';
import type { Role } from './permissions';

// The backend's role codes that MPDSR knows. The backend calls the community role CHA;
// MPDSR's screens call it CHP.
const ROLE_OF_CODE: Record<string, Role> = {
  CHA: 'CHP',
  CHP: 'CHP',
  FACILITY_REPORTER: 'FACILITY_REPORTER',
  FACILITY_CHAIR: 'FACILITY_CHAIR',
  FACILITY_IN_CHARGE: 'FACILITY_IN_CHARGE',
  PCN_COORDINATOR: 'PCN_COORDINATOR',
  SUBCOUNTY_COORDINATOR: 'SUBCOUNTY_COORDINATOR',
  COUNTY_SURVEILLANCE_LEAD: 'COUNTY_SURVEILLANCE_LEAD',
};

const LEVEL_OF_PLACE: Record<PlaceLevel, Level> = {
  COUNTY: 'county',
  SUB_COUNTY: 'sub-county',
  FACILITY: 'facility',
  COMMUNITY: 'community',
};

export function mpdsrRoleOf(code: string): Role | null {
  return ROLE_OF_CODE[code] ?? null;
}

// Some screens still word things by a role. A role MPDSR does not know by code (one an
// administrator created) borrows the wording of the usual role at its place's level.
const WORDING_ROLE_OF_LEVEL: Record<Level, Role> = {
  community: 'CHP',
  facility: 'FACILITY_REPORTER',
  'sub-county': 'SUBCOUNTY_COORDINATOR',
  county: 'COUNTY_SURVEILLANCE_LEAD',
};

// One place the person works at in MPDSR. What they can do there comes from the backend's
// permissions for their roles at that place, so any role an administrator creates just works.
export interface MpdsrPlace {
  organizationAssignmentId: string;
  placeName: string;
  level: Level;
  role: Role;
  // The backend's names for the MPDSR roles held here, and what those roles allow.
  roleName: string;
  permissions: string[];
}

// Every place where the person holds any MPDSR role.
export function mpdsrPlaces(user: AuthUser): MpdsrPlace[] {
  const places: MpdsrPlace[] = [];
  for (const place of user.places ?? []) {
    const held = place.roles.filter((role) => role.module === 'MPDSR');
    if (held.length === 0 || place.place === null) continue;
    const level = LEVEL_OF_PLACE[place.level];
    places.push({
      organizationAssignmentId: place.organizationAssignmentId,
      placeName: place.place.name,
      level,
      role: firstMpdsrRole(place) ?? WORDING_ROLE_OF_LEVEL[level],
      roleName: held.map((role) => role.name ?? role.code).join(' · '),
      permissions: place.permissions ?? [],
    });
  }
  return places;
}

function firstMpdsrRole(place: AuthPlace): Role | null {
  for (const role of place.roles) {
    if (role.module !== 'MPDSR') continue;
    const mpdsrRole = mpdsrRoleOf(role.code);
    if (mpdsrRole !== null) return mpdsrRole;
  }
  return null;
}

// MPDSR's user for the person working at one place.
export function userAt(user: AuthUser, place: MpdsrPlace): User {
  return {
    id: user.id,
    fullName: `${user.firstName} ${user.lastName}`.trim(),
    cadre: '',
    email: user.email,
    level: place.level,
    assignedLocations: [place.placeName],
    role: place.role,
    roleName: place.roleName,
    permissions: place.permissions,
    active: user.status === 'ACTIVE',
  };
}

// The place to work at: the one chosen before if the person still has it, otherwise the first.
export function chosenPlace(places: MpdsrPlace[], chosenId: string): MpdsrPlace | null {
  return places.find((place) => place.organizationAssignmentId === chosenId) ?? places[0] ?? null;
}
