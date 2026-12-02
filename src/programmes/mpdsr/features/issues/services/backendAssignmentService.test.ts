import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/backendApi', () => ({
  server: { get: vi.fn(), getAll: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('../../../auth/backendLocations', () => ({
  getBackendPlaceTree: vi.fn(async () => ({ locations: places, orphans: [], duplicateNames: [] })),
}));

import { server } from '../../../api/backendApi';
import { assignRecommendations, eligiblePeople, targetPlace } from './backendAssignmentService';
import type { CaseResponse } from '../types/backendCase.types';

const places = [
  { id: 'co-1', name: 'Uasin Gishu', type: 'county' as const, parent: '' },
  { id: 'sc-1', name: 'Ainabkoi', type: 'sub-county' as const, parent: 'Uasin Gishu' },
  { id: 'fac-1', name: 'TEST Facility 10', type: 'facility' as const, parent: 'Ainabkoi' },
  { id: 'cu-1', name: 'TEST Unit 01', type: 'community-unit' as const, parent: 'TEST Facility 10' },
];

const caseRecord = { id: 'case-1', facilityId: 'fac-1', communityUnitId: null } as unknown as CaseResponse;

const factors = [
  { id: 'f-poverty', delayLevel: 'FIRST' as const, name: 'Poverty' },
  { id: 'f-roads', delayLevel: 'SECOND' as const, name: 'Poor roads' },
];

const recommendation = (id: string, factorId: string, isActive = true) => ({
  id,
  caseContributingFactorId: `cf-${factorId}`,
  recommendation: 'Text',
  isActive,
  caseContributingFactor: { id: `cf-${factorId}`, contributingFactorId: factorId, isActive: true },
});

beforeEach(() => vi.clearAllMocks());

describe('backend assignments', () => {
  it('finds the place at each level from the case facility', () => {
    expect(targetPlace('facility', caseRecord, places)).toEqual({ facilityId: 'fac-1' });
    expect(targetPlace('sub-county', caseRecord, places)).toEqual({ subCountyId: 'sc-1' });
    expect(targetPlace('county', caseRecord, places)).toEqual({ countyId: 'co-1' });
    expect(() => targetPlace('community', caseRecord, places)).toThrow('no community');
    const community = { ...caseRecord, facilityId: null, communityUnitId: 'cu-1' } as unknown as CaseResponse;
    expect(targetPlace('community', community, places)).toEqual({ communityUnitId: 'cu-1' });
    expect(targetPlace('sub-county', community, places)).toEqual({ subCountyId: 'sc-1' });
  });

  it('lists the people at each level, and nobody where a level does not apply', async () => {
    vi.mocked(server.get).mockImplementation(async (path: string, query?: Record<string, unknown>) => {
      if (path === '/recommendations/cases/case-1') return [recommendation('rec-1', 'f-poverty')] as never;
      if (query?.targetLevel === 'FACILITY') {
        return [{ organizationAssignmentId: 'oa-1', userId: 'u1', firstName: 'Mercy', lastName: 'Bor', email: 'm@test' }] as never;
      }
      throw new Error('not here');
    });
    const people = await eligiblePeople('case-1');
    expect(people.facility).toEqual([{ id: 'u1', fullName: 'Mercy Bor', label: 'Mercy Bor · m@test' }]);
    expect(people.community).toEqual([]);
  });

  it("gives each live recommendation its delay's choice, skipping ones already assigned", async () => {
    vi.mocked(server.get).mockImplementation(async (path: string) => {
      if (path === '/cases/case-1') return caseRecord as never;
      if (path === '/recommendations/cases/case-1') {
        return [recommendation('rec-1', 'f-poverty'), recommendation('rec-2', 'f-roads'), recommendation('rec-3', 'f-roads', false)] as never;
      }
      if (path === '/recommendations/rec-2/assignments') return { assignments: [{ id: 'a-old' }] } as never;
      if (path.endsWith('/assignments')) return { assignments: [] } as never;
      return [] as never;
    });
    await assignRecommendations(
      'case-1',
      [
        { delay: '1st', classification: 'immediate', level: 'facility', responsiblePersonId: 'u1', dueDate: '2026-12-31' },
        { delay: '2nd', classification: 'long-term', level: 'county', responsiblePersonId: 'u2', dueDate: '2027-05-31' },
      ],
      factors,
    );
    expect(vi.mocked(server.post).mock.calls).toEqual([
      [
        '/recommendations/rec-1/assignments',
        { classification: 'IMMEDIATE', targetLevel: 'FACILITY', facilityId: 'fac-1', responsibleUserId: 'u1', dueDate: '2026-12-31' },
      ],
    ]);
  });

  it('says which delay still needs a responsible person', async () => {
    vi.mocked(server.get).mockImplementation(async (path: string) => {
      if (path === '/cases/case-1') return caseRecord as never;
      if (path === '/recommendations/cases/case-1') return [recommendation('rec-1', 'f-poverty')] as never;
      return [] as never;
    });
    await expect(
      assignRecommendations('case-1', [{ delay: '1st', classification: 'immediate', level: 'facility', responsiblePersonId: '', dueDate: '2026-12-31' }], factors),
    ).rejects.toThrow('for the 1st delay');
  });
});
