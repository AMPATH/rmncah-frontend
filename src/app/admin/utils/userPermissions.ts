import type { BackendPermission, BackendRole, OrgAssignment } from '../services/platformApi';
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
