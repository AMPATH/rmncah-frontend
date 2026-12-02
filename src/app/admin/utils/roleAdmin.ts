import type { BackendPermission, BackendRole, ModuleCode, OrgLevel, RoleDraft, RoleScope } from '../services/platformApi';
import { levelLabels } from './roleRules';

export interface PermissionGroup {
  area: string;
  label: string;
  permissions: BackendPermission[];
}

// "mpdsr.case_reviews.read" belongs to the area "case_reviews", shown as "Case reviews".
export function areaOf(code: string) {
  const parts = code.split('.');
  return parts.length > 2 ? parts.slice(1, -1).join('.') : (parts[0] ?? code);
}

export function areaLabel(area: string) {
  const words = area.replace(/[._]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Permissions grouped by area, areas and permissions in alphabetical order.
export function groupPermissions(permissions: BackendPermission[]): PermissionGroup[] {
  const groups = new Map<string, BackendPermission[]>();
  for (const permission of permissions) {
    const area = areaOf(permission.code);
    groups.set(area, [...(groups.get(area) ?? []), permission]);
  }
  return [...groups.entries()]
    .map(([area, list]) => ({ area, label: areaLabel(area), permissions: [...list].sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function permissionIdsOf(role: BackendRole): string[] {
  return (role.permissions ?? []).flatMap((link) => (link.permission ? [link.permission.id] : []));
}

// Where the role applies, in words: "At a facility", "Without a place", "Whole platform".
export function whereLabel(role: Pick<BackendRole, 'scopeType' | 'organizationLevel'>) {
  if (role.scopeType === 'PLATFORM') return 'Whole platform';
  if (role.scopeType === 'ROLE_ONLY') return 'Without a place';
  if (role.scopeType === 'ORGANIZATION' && role.organizationLevel) return `At a ${levelLabels[role.organizationLevel].toLowerCase()}`;
  return 'Not set';
}

// The choices offered for "Where it applies". Platform roles only ever apply platform-wide.
export interface ScopeChoice {
  value: string;
  label: string;
  scopeType: RoleScope;
  organizationLevel: OrgLevel | null;
}

const LEVELS: OrgLevel[] = ['COUNTY', 'SUB_COUNTY', 'FACILITY', 'COMMUNITY'];

export function scopeChoices(module: ModuleCode): ScopeChoice[] {
  if (module === 'PLATFORM') return [{ value: 'PLATFORM', label: 'Whole platform', scopeType: 'PLATFORM', organizationLevel: null }];
  return [
    ...LEVELS.map((level) => ({
      value: level,
      label: `At a ${levelLabels[level].toLowerCase()}`,
      scopeType: 'ORGANIZATION' as const,
      organizationLevel: level,
    })),
    { value: 'ROLE_ONLY', label: 'Without a place', scopeType: 'ROLE_ONLY', organizationLevel: null },
  ];
}

export function scopeValue(draft: Pick<RoleDraft, 'scopeType' | 'organizationLevel'>) {
  return draft.scopeType === 'ORGANIZATION' ? (draft.organizationLevel ?? '') : draft.scopeType;
}

export function emptyDraft(module: ModuleCode = 'MPDSR'): RoleDraft {
  return {
    name: '',
    description: '',
    module,
    scopeType: module === 'PLATFORM' ? 'PLATFORM' : 'ORGANIZATION',
    organizationLevel: module === 'PLATFORM' ? null : 'FACILITY',
    permissionIds: [],
  };
}

export function draftOf(role: BackendRole): RoleDraft {
  return {
    name: role.name,
    description: role.description ?? '',
    module: role.module,
    scopeType: role.scopeType ?? (role.module === 'PLATFORM' ? 'PLATFORM' : 'ORGANIZATION'),
    organizationLevel: role.organizationLevel ?? null,
    permissionIds: permissionIdsOf(role),
  };
}

// The code the backend will make from the name: "Facility Head Nurse" -> FACILITY_HEAD_NURSE.
export function codeFromName(name: string) {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
}

// What is still missing before the role can be saved; empty when it is ready.
export function draftProblems(draft: RoleDraft, others: BackendRole[]): string[] {
  const problems: string[] = [];
  const name = draft.name.trim();
  if (name.length < 3) problems.push('Give the role a name of at least 3 characters.');
  else if (others.some((role) => role.name.trim().toLowerCase() === name.toLowerCase() && role.module === draft.module))
    problems.push('Another role in this programme already has this name.');
  if (draft.scopeType === 'ORGANIZATION' && !draft.organizationLevel) problems.push('Choose where the role applies.');
  if (draft.permissionIds.length === 0) problems.push('Choose at least one permission.');
  return problems;
}
