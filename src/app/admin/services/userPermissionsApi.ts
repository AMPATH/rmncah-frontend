import { backendRequest } from '../../auth/services/authApi';
import type { BackendPermission, OrgAssignment } from './platformApi';

// Individual permissions: extra permissions given to one person on top of their roles (GRANT),
// or permissions their roles give that are taken away for that person alone (REMOVE).
// Written from the backend team's integration guide, before the endpoints were published:
// the reply shapes are read loosely here, so a small difference won't break the page.

export type GrantEffect = 'GRANT' | 'REMOVE';

export interface PermissionGrant {
  id: string;
  userId: string;
  permissionId: string;
  // Set for MPDSR and EmONC grants (the place it applies at); null for platform grants.
  organizationAssignmentId: string | null;
  effect: GrantEffect;
  expiresAt: string | null;
  revokedAt: string | null;
  grantedAt: string | null;
  permission?: BackendPermission | null;
  organizationAssignment?: OrgAssignment | null;
}

export interface NewGrant {
  userId: string;
  permissionId: string;
  organizationAssignmentId?: string;
  expiresAt?: string;
  // Only sent to take away a permission their roles give; a plain grant leaves it out.
  effect?: 'REMOVE';
}

type RawGrant = Partial<PermissionGrant> & { createdAt?: string; assignedAt?: string };

function toGrant(raw: RawGrant): PermissionGrant {
  return {
    id: raw.id ?? '',
    userId: raw.userId ?? '',
    permissionId: raw.permissionId ?? raw.permission?.id ?? '',
    organizationAssignmentId: raw.organizationAssignmentId ?? null,
    effect: raw.effect === 'REMOVE' ? 'REMOVE' : 'GRANT',
    expiresAt: raw.expiresAt ?? null,
    revokedAt: raw.revokedAt ?? null,
    grantedAt: raw.grantedAt ?? raw.assignedAt ?? raw.createdAt ?? null,
    permission: raw.permission ?? null,
    organizationAssignment: raw.organizationAssignment ?? null,
  };
}

// The reply may be a plain list, or a list split into current and past grants.
export function readGrants(reply: unknown): PermissionGrant[] {
  if (Array.isArray(reply)) return reply.map((item) => toGrant(item as RawGrant));
  if (reply && typeof reply === 'object') {
    const lists = Object.values(reply as Record<string, unknown>).filter(Array.isArray) as RawGrant[][];
    const seen = new Set<string>();
    return lists
      .flat()
      .map(toGrant)
      .filter((grant) => (seen.has(grant.id) ? false : (seen.add(grant.id), true)));
  }
  return [];
}

export async function listGrants(userId: string): Promise<PermissionGrant[]> {
  return readGrants((await backendRequest<unknown>(`/user-permissions/user/${userId}`)).data);
}

export async function grantPermission(grant: NewGrant): Promise<void> {
  await backendRequest<unknown>('/user-permissions', { method: 'POST', body: JSON.stringify(grant) });
}

export async function revokeGrant(grantId: string): Promise<void> {
  await backendRequest<unknown>(`/user-permissions/${grantId}/revoke`, { method: 'PATCH' });
}
