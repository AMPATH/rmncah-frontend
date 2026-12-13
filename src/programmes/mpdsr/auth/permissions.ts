export type Role =
  | 'CHP'
  | 'FACILITY_REPORTER'
  | 'FACILITY_CHAIR'
  | 'FACILITY_IN_CHARGE'
  | 'PCN_COORDINATOR'
  | 'SUBCOUNTY_COORDINATOR'
  | 'COUNTY_SURVEILLANCE_LEAD';

export const roleLabels: Record<Role, string> = {
  CHP: 'Community Health Provider',
  FACILITY_REPORTER: 'Facility Reporter',
  FACILITY_CHAIR: 'Facility MPDSR Chair',
  FACILITY_IN_CHARGE: 'Facility In-Charge',
  PCN_COORDINATOR: 'PCN Coordinator',
  SUBCOUNTY_COORDINATOR: 'Sub-county Coordinator',
  COUNTY_SURVEILLANCE_LEAD: 'County Surveillance Lead',
};

export type Permission =
  | 'issue.log'
  | 'issue.logNearMiss'
  | 'issue.review'
  | 'recommendation.add'
  | 'recommendation.accept'
  | 'recommendation.escalate'
  | 'recommendation.markDone'
  | 'recommendation.approve'
  | 'recommendation.reassign'
  | 'escalation.read'
  | 'escalation.claim'
  | 'reports.view'
  | 'reports.export';

// The backend permission behind each MPDSR action. They decide what anyone can do, so roles an
// administrator creates or changes work without code changes.
export const backendPermissionFor: Record<Permission, string> = {
  'issue.log': 'mpdsr.cases.create',
  'issue.logNearMiss': 'mpdsr.cases.create',
  'issue.review': 'mpdsr.case_reviews.create',
  'recommendation.add': 'mpdsr.recommendations.create',
  'recommendation.accept': 'mpdsr.recommendations.accept',
  // The backend moves work up or down under the same permission as accepting it.
  'recommendation.escalate': 'mpdsr.recommendations.accept',
  'recommendation.markDone': 'mpdsr.recommendations.mark_done',
  'recommendation.approve': 'mpdsr.recommendations.approve',
  'recommendation.reassign': 'mpdsr.recommendations.reassign',
  // Work escalated to PCN Coordinators, which they see and claim without a place.
  'escalation.read': 'mpdsr.recommendation_escalations.read',
  'escalation.claim': 'mpdsr.recommendation_escalations.claim',
  'reports.view': 'mpdsr.reports.read',
  'reports.export': 'mpdsr.reports.export',
};

interface HasPermissions {
  level?: string;
  // The permissions of the person's roles at their current place, from the backend.
  permissions?: string[];
}

export function can(user: HasPermissions | null, permission: Permission): boolean {
  if (!user?.permissions?.includes(backendPermissionFor[permission])) return false;
  // Near misses are logged at facilities only.
  return permission !== 'issue.logNearMiss' || user.level !== 'community';
}

export function canAny(user: HasPermissions | null, permissions: Permission[]): boolean {
  return permissions.length === 0 || permissions.some((permission) => can(user, permission));
}
