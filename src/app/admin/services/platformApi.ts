import { backendRequest, type AccountStatus } from '../../auth/services/authApi';

// Platform user management, against the backend's users, roles and assignment routes.
// Every call here needs a System Administrator (platform.* permissions).

export type ModuleCode = 'PLATFORM' | 'MPDSR' | 'EMONC';
export type OrgLevel = 'COUNTY' | 'SUB_COUNTY' | 'FACILITY' | 'COMMUNITY';

export interface BackendUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string | null;
  cadreId: string | null;
  status: AccountStatus;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// PLATFORM: system administration. ORGANIZATION: given at a place of organizationLevel.
// ROLE_ONLY: held without a place (such as the PCN Coordinator).
export type RoleScope = 'PLATFORM' | 'ORGANIZATION' | 'ROLE_ONLY';

export interface BackendPermission {
  id: string;
  code: string;
  name: string;
  description: string | null;
  module: ModuleCode;
}

export interface BackendRole {
  id: string;
  code: string;
  name: string;
  description: string | null;
  module: ModuleCode;
  // Sent by backends with editable roles; older ones leave these out.
  scopeType?: RoleScope;
  organizationLevel?: OrgLevel | null;
  isActive?: boolean;
  isSystem?: boolean;
  activeUserCount?: number;
  permissions?: { permission?: BackendPermission | null }[];
}

// What an administrator fills in for a new role, or changes on an existing one.
export interface RoleDraft {
  name: string;
  description: string;
  module: ModuleCode;
  scopeType: RoleScope;
  organizationLevel: OrgLevel | null;
  permissionIds: string[];
}

export interface Place {
  id: string;
  name: string;
}

export interface OrgAssignment {
  id: string;
  userId: string;
  level: OrgLevel;
  countyId: string | null;
  subCountyId: string | null;
  facilityId: string | null;
  communityUnitId: string | null;
  startDate: string;
  endDate: string | null;
  county?: Place | null;
  subCounty?: Place | null;
  facility?: Place | null;
  communityUnit?: Place | null;
}

export interface RoleAssignment {
  id: string;
  userId: string;
  roleId: string;
  organizationAssignmentId: string | null;
  assignedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  role?: BackendRole;
  organizationAssignment?: OrgAssignment | null;
}

export interface NewUser {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
}

// The chosen place for a role: its level and the ID at that level.
export interface PlaceChoice {
  level: OrgLevel;
  id: string;
}

const json = (body: unknown): RequestInit => ({ body: JSON.stringify(body) });

async function get<T>(path: string) {
  return (await backendRequest<T>(path)).data;
}

// Reads every page of a paged list (the backend gives at most 100 rows a page).
async function getAll<T>(path: string, query: Record<string, string> = {}): Promise<T[]> {
  const pageOf = (page: number) => {
    const params = new URLSearchParams({ ...query, page: String(page), limit: '100' });
    return backendRequest<T[]>(`${path}?${params}`);
  };
  const first = await pageOf(1);
  const totalPages = first.meta?.totalPages ?? 1;
  const rest = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => pageOf(index + 2)));
  return [first, ...rest].flatMap((reply) => reply.data ?? []);
}

export const listUsers = () => get<BackendUser[]>('/users');
export const getUser = (id: string) => get<BackendUser>(`/users/${id}`);
// The backend needs a module when listing roles, so this asks for each one.
export async function listRoles(): Promise<BackendRole[]> {
  const modules: ModuleCode[] = ['PLATFORM', 'MPDSR', 'EMONC'];
  const lists = await Promise.all(modules.map((module) => get<BackendRole[]>(`/roles?module=${module}`)));
  return lists.flat();
}

// Every role in every programme, active or not, with its permissions and how many people hold it.
export const listAllRoles = () => get<BackendRole[]>('/roles?includeInactive=true');
export const listPermissions = (module: ModuleCode) => get<BackendPermission[]>(`/permissions?module=${module}`);

const roleBody = (draft: RoleDraft) => ({
  name: draft.name.trim(),
  description: draft.description.trim() || null,
  scopeType: draft.scopeType,
  organizationLevel: draft.scopeType === 'ORGANIZATION' ? draft.organizationLevel : null,
});

// Creates the role with its permissions in one step. The backend makes the code from the name.
export async function createRole(draft: RoleDraft) {
  const { description, organizationLevel, ...rest } = roleBody(draft);
  const body = {
    ...rest,
    module: draft.module,
    permissionIds: draft.permissionIds,
    ...(description ? { description } : {}),
    ...(organizationLevel ? { organizationLevel } : {}),
  };
  return (await backendRequest<BackendRole>('/roles', { method: 'POST', ...json(body) })).data;
}

// Saves the details and the whole permission set in one call. The backend finds roles by code.
// The scope is only sent when it changed, since the backend refuses scope changes for built-in
// roles and roles someone holds.
export async function updateRole(role: BackendRole, draft: RoleDraft) {
  const { scopeType, organizationLevel, ...details } = roleBody(draft);
  const scopeChanged = scopeType !== role.scopeType || (organizationLevel ?? null) !== (role.organizationLevel ?? null);
  const body = { ...details, ...(scopeChanged ? { scopeType, organizationLevel } : {}), permissionIds: draft.permissionIds };
  await backendRequest<BackendRole>(`/roles/${encodeURIComponent(role.code)}`, { method: 'PATCH', ...json(body) });
}

export async function setRoleActive(role: BackendRole, isActive: boolean) {
  const action = isActive ? 'activate' : 'deactivate';
  await backendRequest<BackendRole>(`/roles/${encodeURIComponent(role.code)}/${action}`, { method: 'PATCH' });
}

// One change to roles, permissions or who holds a role, newest first.
export interface AuditLog {
  id: string;
  action: string;
  entityType: 'ROLE' | 'USER_ROLE_ASSIGNMENT';
  entityId: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; firstName: string; lastName: string } | null;
}

export const listAuditLogs = (limit = 50) => get<AuditLog[]>(`/rbac-audit/recent?limit=${limit}`);

export const listRoleAssignments = () => get<RoleAssignment[]>('/user-role-assignments');
export const listOrgAssignments = () => get<OrgAssignment[]>('/user-organization-assignments');
export const roleAssignmentsOf = (userId: string) => get<RoleAssignment[]>(`/user-role-assignments/user/${userId}`);
export const orgAssignmentsOf = (userId: string) => get<OrgAssignment[]>(`/user-organization-assignments/user/${userId}`);

// Creates the account as PENDING; the backend emails the invitation (valid 24 hours).
export async function createUser(user: NewUser) {
  const body: NewUser = { firstName: user.firstName.trim(), lastName: user.lastName.trim(), email: user.email.trim() };
  if (user.phoneNumber?.trim()) body.phoneNumber = user.phoneNumber.trim();
  return (await backendRequest<BackendUser>('/users', { method: 'POST', ...json(body) })).data;
}

export async function updateUser(id: string, changes: Partial<NewUser>) {
  return (await backendRequest<BackendUser>(`/users/${id}`, { method: 'PATCH', ...json(changes) })).data;
}

export async function deactivateUser(id: string) {
  await backendRequest<void>(`/users/${id}`, { method: 'DELETE' });
}

export async function restoreUser(id: string) {
  await backendRequest<void>(`/users/${id}/restore`, { method: 'PATCH' });
}

export async function resendInvitation(userId: string) {
  await backendRequest<void>(`/invitations/${userId}/resend`, { method: 'POST' });
}

export async function revokeRole(assignmentId: string) {
  await backendRequest<void>(`/user-role-assignments/${assignmentId}/revoke`, { method: 'PATCH' });
}

const placeField: Record<OrgLevel, keyof OrgAssignment> = {
  COUNTY: 'countyId',
  SUB_COUNTY: 'subCountyId',
  FACILITY: 'facilityId',
  COMMUNITY: 'communityUnitId',
};

// The user's active assignment to that exact place, if they already have one.
export function activeAssignmentAt(assignments: OrgAssignment[], place: PlaceChoice) {
  return assignments.find(
    (assignment) => assignment.endDate === null && assignment.level === place.level && assignment[placeField[place.level]] === place.id,
  );
}

// Gives a user a role, at a place when the role needs one. The backend allows one active assignment
// per user and place, so an MPDSR and an EmONC role at the same facility share it.
export async function assignRole(userId: string, roleId: string, place: PlaceChoice | null) {
  let organizationAssignmentId: string | undefined;
  if (place) {
    const existing = activeAssignmentAt(await orgAssignmentsOf(userId), place);
    organizationAssignmentId =
      existing?.id ??
      (
        await backendRequest<OrgAssignment>('/user-organization-assignments', {
          method: 'POST',
          ...json({ userId, level: place.level, [placeField[place.level]]: place.id }),
        })
      ).data.id;
  }
  await backendRequest<RoleAssignment>('/user-role-assignments', {
    method: 'POST',
    ...json(organizationAssignmentId ? { userId, roleId, organizationAssignmentId } : { userId, roleId }),
  });
}

export const listCounties = () => getAll<Place>('/counties');
export const listAllFacilities = () => getAll<Place>('/facilities', { isActive: 'true' });
export const listSubCounties = (countyId: string) => getAll<Place>('/sub-counties', { countyId });
export const listFacilities = (subCountyId: string) => getAll<Place>('/facilities', { subCountyId, isActive: 'true' });
export const listCommunityUnits = (facilityId: string) => getAll<Place>('/community-units', { facilityId, isActive: 'true' });

// Whether the signed-in person can manage users (only a System Administrator can read roles).
export async function canManageUsers(): Promise<boolean> {
  try {
    await backendRequest<BackendRole[]>('/roles?module=PLATFORM');
    return true;
  } catch {
    return false;
  }
}

// Who receives a facility's escalated MPDSR work (normally its PCN Coordinator), and how many days
// a holder has to accept before it moves to them. Only entries with no end date are in force.
export interface EscalationEntry {
  id: string;
  facilityId: string;
  escalateToUserId: string;
  acceptanceDays: number;
  activeFrom: string;
  activeTo: string | null;
}

export interface EscalationChoice {
  facilityId: string;
  escalateToUserId: string;
  acceptanceDays: number;
}

export const listEscalationMatrix = () => get<EscalationEntry[]>('/escalation-matrix');

// The entry in force for a facility: the one with no end date.
export function currentEntry(entries: EscalationEntry[], facilityId: string): EscalationEntry | undefined {
  return entries.find((entry) => entry.facilityId === facilityId && entry.activeTo === null);
}

// Changes the facility's entry in force, or adds one if it has none.
export async function saveEscalation(current: EscalationEntry | undefined, choice: EscalationChoice) {
  const { facilityId, escalateToUserId, acceptanceDays } = choice;
  if (current) {
    await backendRequest<EscalationEntry>(`/escalation-matrix/${current.id}`, {
      method: 'PATCH',
      ...json({ escalateToUserId, acceptanceDays }),
    });
  } else {
    await backendRequest<EscalationEntry>('/escalation-matrix', {
      method: 'POST',
      ...json({ facilityId, escalateToUserId, acceptanceDays }),
    });
  }
}
