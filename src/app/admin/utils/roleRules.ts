import type { BackendRole, BackendUser, ModuleCode, OrgAssignment, OrgLevel, RoleAssignment } from '../services/platformApi';

// The kind of place each role is assigned to, as in the backend's role assignment rules.
// Roles not listed here (System Administrator) cover the whole programme.
const LEVEL_OF_ROLE: Record<string, OrgLevel> = {
  CHP: 'COMMUNITY',
  CHA: 'COMMUNITY',
  FACILITY_REPORTER: 'FACILITY',
  FACILITY_CHAIR: 'FACILITY',
  FACILITY_IN_CHARGE: 'FACILITY',
  PCN_COORDINATOR: 'FACILITY',
  SUBCOUNTY_COORDINATOR: 'SUB_COUNTY',
  COUNTY_SURVEILLANCE_LEAD: 'COUNTY',
  PROGRAM_LEAD: 'COUNTY',
  COUNTY_MENTOR_RH: 'COUNTY',
  MENTOR: 'FACILITY',
  MENTEE: 'FACILITY',
};

// A role from a backend with editable roles says its own level; built-in roles from an older
// backend are looked up by code.
export function levelOfRole(role: string | Pick<BackendRole, 'code' | 'scopeType' | 'organizationLevel'>): OrgLevel | null {
  if (typeof role === 'string') return LEVEL_OF_ROLE[role] ?? null;
  if (role.scopeType) return role.scopeType === 'ORGANIZATION' ? (role.organizationLevel ?? null) : null;
  return LEVEL_OF_ROLE[role.code] ?? null;
}

export const levelLabels: Record<OrgLevel, string> = {
  COUNTY: 'County',
  SUB_COUNTY: 'Sub-county',
  FACILITY: 'Facility',
  COMMUNITY: 'Community unit',
};

export const moduleLabels: Record<ModuleCode, string> = {
  PLATFORM: 'Platform',
  MPDSR: 'MPDSR',
  EMONC: 'EmONC',
};

export const statusLabels: Record<BackendUser['status'], string> = {
  ACTIVE: 'Active',
  PENDING: 'Invitation sent',
  INACTIVE: 'Inactive',
  DEACTIVATED: 'Deactivated',
};

export function fullName(user: Pick<BackendUser, 'firstName' | 'lastName'>) {
  return `${user.firstName} ${user.lastName}`.trim();
}

export function placeName(assignment: OrgAssignment | null | undefined): string {
  if (!assignment) return '';
  const place =
    assignment.communityUnit ?? assignment.facility ?? assignment.subCounty ?? assignment.county ?? null;
  return place?.name ?? levelLabels[assignment.level];
}

export interface HeldRole {
  assignmentId: string;
  role: BackendRole;
  place: string;
  // The place assignment the role is held at; null for a role with no place.
  placeId: string | null;
}

// A user's current (not revoked, not expired) roles, with the place each one covers.
export function heldRoles(assignments: RoleAssignment[], roles: BackendRole[], orgs: OrgAssignment[], today = new Date()): HeldRole[] {
  const now = today.getTime();
  return assignments
    .filter((assignment) => assignment.revokedAt === null && (assignment.expiresAt === null || new Date(assignment.expiresAt).getTime() > now))
    .flatMap((assignment) => {
      const role = assignment.role ?? roles.find((item) => item.id === assignment.roleId);
      if (!role) return [];
      // The place loaded on its own carries its name; the one inside the role assignment may not.
      const org = orgs.find((item) => item.id === assignment.organizationAssignmentId) ?? assignment.organizationAssignment ?? null;
      return [{ assignmentId: assignment.id, role, place: placeName(org), placeId: assignment.organizationAssignmentId ?? null }];
    });
}

// "Facility Reporter at Huruma SCH", or just the role name for a programme-wide role.
export function describeHeld(held: HeldRole) {
  return held.place ? `${held.role.name} at ${held.place}` : held.role.name;
}
