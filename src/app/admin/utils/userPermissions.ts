import type { BackendPermission, BackendRole, ModuleCode, OrgAssignment } from '../services/platformApi';
import { placeName } from './roleRules';
import type { PermissionGrant } from '../services/userPermissionsApi';

export type GrantStatus = 'Active' | 'Expired' | 'Revoked';

export function grantStatus(grant: PermissionGrant, now = new Date()): GrantStatus {
  if (grant.revokedAt) return 'Revoked';
  if (grant.expiresAt && new Date(grant.expiresAt).getTime() <= now.getTime()) return 'Expired';
  return 'Active';
}

// Active grants first, then the rest newest first.
export function sortGrants(grants: PermissionGrant[], now = new Date()): PermissionGrant[] {
  const rank = (grant: PermissionGrant) => (grantStatus(grant, now) === 'Active' ? 0 : 1);
  return [...grants].sort((a, b) => rank(a) - rank(b) || (b.grantedAt ?? '').localeCompare(a.grantedAt ?? ''));
}

export interface RolePermission {
  permission: BackendPermission;
  // The roles it comes from, by name.
  roles: string[];
}

// Every permission the person's roles give them, once each, with the roles it comes from.
export function rolePermissions(roles: BackendRole[]): RolePermission[] {
  const byCode = new Map<string, RolePermission>();
  for (const role of roles) {
    for (const entry of role.permissions ?? []) {
      const permission = entry.permission;
      if (!permission) continue;
      const found = byCode.get(permission.code);
      if (found) {
        if (!found.roles.includes(role.name)) found.roles.push(role.name);
      } else {
        byCode.set(permission.code, { permission, roles: [role.name] });
      }
    }
  }
  return [...byCode.values()].sort((a, b) => a.permission.module.localeCompare(b.permission.module) || a.permission.code.localeCompare(b.permission.code));
}

// The places a programme permission can be given at: the person's current place assignments.
export function activePlaces(orgs: OrgAssignment[]): OrgAssignment[] {
  return orgs.filter((org) => org.endDate === null);
}

// The end of the chosen day, as the backend's expiry.
export function expiryOf(date: string): string {
  return `${date}T23:59:59.000Z`;
}

// One list of permissions on the person's page: a programme at one of their places, a
// programme role held with no place, or the platform.
export interface PermissionScope {
  key: string;
  module: ModuleCode;
  // The place assignment; null for the platform or a role with no place.
  placeId: string | null;
  label: string;
  // The roles the person holds here.
  roles: BackendRole[];
  // A role with no place can't have its permissions changed for one person.
  editable: boolean;
}

export type RowState = 'role' | 'removed' | 'added' | 'off';

export interface PermissionRow {
  permission: BackendPermission;
  // The roles held here that give it, by name.
  fromRoles: string[];
  // This person's own active grant or removal of it here, if any.
  record: PermissionGrant | null;
  state: RowState;
  on: boolean;
}

interface HeldAt {
  role: BackendRole;
  placeId: string | null;
}

const moduleOrder: ModuleCode[] = ['MPDSR', 'EMONC', 'PLATFORM'];

function moduleOfRecord(record: PermissionGrant, catalogue: BackendPermission[]): ModuleCode | undefined {
  return record.permission?.module ?? catalogue.find((item) => item.id === record.permissionId)?.module;
}

// The lists to show: one per programme place the person holds a role at (or has their own
// grants at), one per programme with a role held without a place, and the platform.
export function permissionScopes(
  held: HeldAt[],
  records: PermissionGrant[],
  orgs: OrgAssignment[],
  catalogue: BackendPermission[],
  showPlatform: boolean,
): PermissionScope[] {
  const scopes = new Map<string, PermissionScope>();
  const labelOf = (placeId: string) => placeName(orgs.find((org) => org.id === placeId)) || 'Their place';
  const scopeFor = (module: ModuleCode, placeId: string | null) => {
    const key = module === 'PLATFORM' ? 'PLATFORM' : `${module}:${placeId ?? 'none'}`;
    let scope = scopes.get(key);
    if (!scope) {
      scope = {
        key,
        module,
        placeId: module === 'PLATFORM' ? null : placeId,
        label: module === 'PLATFORM' ? 'Whole platform' : placeId ? labelOf(placeId) : 'No fixed place',
        roles: [],
        editable: module === 'PLATFORM' || placeId !== null,
      };
      scopes.set(key, scope);
    }
    return scope;
  };

  for (const { role, placeId } of held) scopeFor(role.module, placeId).roles.push(role);
  for (const record of records) {
    const module = moduleOfRecord(record, catalogue);
    if (module) scopeFor(module, record.organizationAssignmentId);
  }
  if (showPlatform) scopeFor('PLATFORM', null);

  return [...scopes.values()].sort(
    (a, b) => moduleOrder.indexOf(a.module) - moduleOrder.indexOf(b.module) || a.label.localeCompare(b.label),
  );
}

// Every permission of the scope's programme, ticked when the person has it there: from a role
// (unless taken away for them) or given to them alone.
export function permissionRows(scope: PermissionScope, catalogue: BackendPermission[], records: PermissionGrant[]): PermissionRow[] {
  const here = records.filter(
    (record) => (record.organizationAssignmentId ?? null) === scope.placeId && moduleOfRecord(record, catalogue) === scope.module,
  );
  return catalogue
    .filter((permission) => permission.module === scope.module)
    .map((permission) => {
      const fromRoles = scope.roles
        .filter((role) => (role.permissions ?? []).some((entry) => entry.permission?.code === permission.code))
        .map((role) => role.name);
      const record = here.find((item) => item.permissionId === permission.id) ?? null;
      let state: RowState = 'off';
      if (record?.effect === 'GRANT') state = 'added';
      else if (record?.effect === 'REMOVE') state = fromRoles.length > 0 ? 'removed' : 'off';
      else if (fromRoles.length > 0) state = 'role';
      return { permission, fromRoles, record, state, on: state === 'role' || state === 'added' };
    })
    .sort((a, b) => a.permission.name.localeCompare(b.permission.name));
}
