import { describe, expect, it } from 'vitest';
import type { BackendPermission, BackendRole } from './services/platformApi';
import { areaOf, codeFromName, draftOf, draftProblems, emptyDraft, groupPermissions, scopeChoices, whereLabel } from './utils/roleAdmin';
import { levelOfRole } from './utils/roleRules';

const permission = (id: string, code: string, name = code): BackendPermission => ({ id, code, name, description: null, module: 'MPDSR' });
const role = (extra: Partial<BackendRole> = {}): BackendRole => ({
  id: 'r1',
  code: 'FACILITY_HEAD_NURSE',
  name: 'Facility Head Nurse',
  description: null,
  module: 'MPDSR',
  scopeType: 'ORGANIZATION',
  organizationLevel: 'FACILITY',
  isActive: true,
  isSystem: false,
  activeUserCount: 0,
  permissions: [{ permission: permission('p1', 'mpdsr.dashboard.read') }],
  ...extra,
});

describe('permission groups', () => {
  it('groups permissions by the area in their code', () => {
    expect(areaOf('mpdsr.case_reviews.read')).toBe('case_reviews');
    const groups = groupPermissions([
      permission('p1', 'mpdsr.recommendations.read', 'View recommendations'),
      permission('p2', 'mpdsr.case_reviews.read', 'View reviews'),
      permission('p3', 'mpdsr.recommendations.update', 'Update recommendations'),
    ]);
    expect(groups.map((group) => group.label)).toEqual(['Case reviews', 'Recommendations']);
    expect(groups[1].permissions.map((item) => item.id)).toEqual(['p3', 'p1']);
  });
});

describe('where a role applies', () => {
  it('describes each scope', () => {
    expect(whereLabel(role())).toBe('At a facility');
    expect(whereLabel(role({ scopeType: 'ROLE_ONLY', organizationLevel: null }))).toBe('Without a place');
    expect(whereLabel(role({ scopeType: 'PLATFORM', organizationLevel: null }))).toBe('Whole platform');
  });

  it('offers only the platform scope for platform roles', () => {
    expect(scopeChoices('PLATFORM').map((choice) => choice.value)).toEqual(['PLATFORM']);
    expect(scopeChoices('MPDSR').map((choice) => choice.value)).toEqual(['COUNTY', 'SUB_COUNTY', 'FACILITY', 'COMMUNITY', 'ROLE_ONLY']);
  });

  it("uses the role's own level when the backend sends it", () => {
    expect(levelOfRole(role({ code: 'PCN_COORDINATOR', scopeType: 'ROLE_ONLY', organizationLevel: null }))).toBeNull();
    expect(levelOfRole(role({ code: 'NEW_ROLE', organizationLevel: 'SUB_COUNTY' }))).toBe('SUB_COUNTY');
    expect(levelOfRole({ code: 'CHA' })).toBe('COMMUNITY');
  });
});

describe('role drafts', () => {
  it('makes the code the backend will make', () => {
    expect(codeFromName(' Facility Head-Nurse ')).toBe('FACILITY_HEAD_NURSE');
  });

  it('starts from the role being edited', () => {
    expect(draftOf(role())).toMatchObject({ name: 'Facility Head Nurse', scopeType: 'ORGANIZATION', organizationLevel: 'FACILITY', permissionIds: ['p1'] });
  });

  it('lists what is missing before saving', () => {
    expect(draftProblems(emptyDraft(), [])).toEqual(['Give the role a name of at least 3 characters.', 'Choose at least one permission.']);
    const draft = { ...emptyDraft(), name: 'facility head nurse', permissionIds: ['p1'] };
    expect(draftProblems(draft, [role()])).toEqual(['Another role in this programme already has this name.']);
    expect(draftProblems(draft, [role({ module: 'EMONC' })])).toEqual([]);
  });
});
