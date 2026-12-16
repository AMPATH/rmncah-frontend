import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/backendApi', () => ({
  server: { get: vi.fn(), getAll: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('./causeService', () => ({
  getCausesOfDeath: vi.fn(async () => [
    { id: 'c-pph', code: 'JA43', name: 'Postpartum haemorrhage', appliesTo: 'maternal', active: true },
  ]),
  causeLabel: (cause: { code: string; name: string }) => `${cause.code} · ${cause.name}`,
}));
vi.mock('./contributingFactorService', () => ({
  getBackendFactors: vi.fn(async () => [{ id: 'f-poverty', delayLevel: 'FIRST', name: 'Poverty' }]),
}));
vi.mock('../../../auth/backendLocations', () => ({
  getBackendPlaceTree: vi.fn(async () => ({
    locations: [
      { id: 'sc-1', name: 'AINABKOI', type: 'sub-county', parent: 'Uasin Gishu' },
      { id: 'fac-1', name: 'TEST Uasin Gishu Facility 01', type: 'facility', parent: 'AINABKOI' },
    ],
    orphans: [],
    duplicateNames: [],
  })),
}));

import { server } from '../../../api/backendApi';
import { getBackendPlaceTree } from '../../../auth/backendLocations';
import { setWorkingPlaceId } from '../../../api/workingPlace';
import { archiveBackendCase, caseLookups, caseUpdateBody, createBackendCase, getBackendCase, getBackendCases } from './backendCaseService';
import type { NewIssue, StoredIssue } from './issueService';
import type { CaseResponse } from '../types/backendCase.types';

const issue: NewIssue = {
  setting: 'facility',
  loggedAt: 'TEST Uasin Gishu Facility 01',
  issueType: 'maternal',
  dateOfBirth: '1995-03-01',
  gender: 'female',
  causeOfDeath: 'JA43 · Postpartum haemorrhage',
  periodOfDeath: 'postpartum',
  gestationWeeks: '',
  daysPostpartum: '3',
  dateOfDeath: '2026-11-20',
  dateOfNotification: '2026-11-21',
  dateOfAudit: '',
  contributingFactors: ['1st delay: Poverty'],
  comments: 'Bled after delivery.',
};

const reply: CaseResponse = {
  id: 'case-1',
  caseNumber: 'MPDSR-2026-0001',
  caseType: 'MATERNAL',
  status: 'NOTIFIED',
  reportingSetting: 'FACILITY',
  facilityId: 'fac-1',
  communityUnitId: null,
  reportedBy: 'u1',
  dateOfBirth: '1995-03-01',
  gender: 'FEMALE',
  notificationDate: '2026-11-21',
  comments: 'Bled after delivery.',
  maternalDetails: {
    id: 'd1',
    caseId: 'case-1',
    dateOfDeath: '2026-11-20',
    deathPeriod: 'POSTPARTUM',
    daysPostpartum: 3,
    provisionalCauseId: 'c-pph',
    finalCauseId: null,
  },
  contributingFactors: [{ id: 'cf-1', contributingFactorId: 'f-poverty', isActive: true }],
  createdAt: '2026-11-21T08:00:00.000Z',
  updatedAt: '2026-11-21T08:00:00.000Z',
};

const stored = (): StoredIssue => ({ ...issue, id: 'case-1', code: 'MPDSR-2026-0001', dateLogged: '2026-11-21' });

beforeEach(() => vi.clearAllMocks());

describe('cases on the backend', () => {
  it('reads cases as issues, with the place and factors by name', async () => {
    vi.mocked(server.getAll).mockResolvedValue([reply, { ...reply, id: 'case-2', status: 'DRAFT' }]);
    const all = await getBackendCases();
    expect(all).toHaveLength(1);
    const [found] = all;
    expect(server.getAll).toHaveBeenCalledWith('/cases');
    expect(found).toMatchObject({
      id: 'case-1',
      code: 'MPDSR-2026-0001',
      loggedAt: 'TEST Uasin Gishu Facility 01',
      causeOfDeath: 'JA43 · Postpartum haemorrhage',
      contributingFactors: ['1st delay: Poverty'],
      loggedById: 'u1',
    });
  });

  const wording = [{ gap: '1st delay: Poverty', text: 'Community savings for transport' }];

  it('saves the case as a draft, adds each factor its recommendation, then sends it', async () => {
    vi.mocked(server.post).mockResolvedValue({ ...reply, status: 'DRAFT' });
    vi.mocked(server.get).mockImplementation(async (path: string) =>
      (path.startsWith('/recommendations') ? [] : reply) as never,
    );
    const saved = await createBackendCase(issue, wording);
    expect(vi.mocked(server.post).mock.calls).toEqual([
      ['/cases', expect.objectContaining({ facilityId: 'fac-1', contributingFactorIds: ['f-poverty'], caseType: 'MATERNAL' })],
      ['/recommendations/cases/case-1', { caseContributingFactorId: 'cf-1', recommendation: 'Community savings for transport' }],
      ['/cases/case-1/submit', {}],
    ]);
    expect(saved.code).toBe('MPDSR-2026-0001');
  });

  it('reads a single case with its factors from its recommendations', async () => {
    const { contributingFactors: _left, ...withoutFactors } = reply;
    void _left;
    vi.mocked(server.get).mockImplementation(async (path: string) =>
      (path === '/recommendations/cases/case-1'
        ? [
            { id: 'rec-1', caseContributingFactorId: 'cf-1', recommendation: 'Savings', isActive: true, caseContributingFactor: { id: 'cf-1', contributingFactorId: 'f-poverty', isActive: true } },
            { id: 'rec-2', caseContributingFactorId: 'cf-9', recommendation: 'Old', isActive: false, caseContributingFactor: { id: 'cf-9', contributingFactorId: 'f-poverty', isActive: false } },
          ]
        : withoutFactors) as never,
    );
    const found = await getBackendCase('case-1');
    expect(found.contributingFactors).toEqual(['1st delay: Poverty']);
    // The reporter's wording comes with it, by delay, for the Chair's review.
    expect(found.recommendationTexts).toEqual({ '1st': 'Savings' });
  });

  it("doesn't start a case when a delay has no recommendation", async () => {
    await expect(createBackendCase(issue, [])).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining('a recommendation for the 1st delay'),
    });
    expect(server.post).not.toHaveBeenCalled();
  });

  it('says what is missing instead of sending an incomplete case', async () => {
    await expect(createBackendCase({ ...issue, loggedAt: 'Somewhere unknown' }, wording)).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining('Backend ID for "Somewhere unknown"'),
    });
    expect(server.post).not.toHaveBeenCalled();
  });

  it('sends only what the reporter may change', async () => {
    const body = caseUpdateBody(stored(), { ...issue, comments: '', daysPostpartum: '5' }, await caseLookups());
    expect(body).toEqual({
      dateOfBirth: '1995-03-01',
      notificationDate: '2026-11-21',
      contributingFactorIds: ['f-poverty'],
      details: { dateOfDeath: '2026-11-20', deathPeriod: 'POSTPARTUM', provisionalCauseId: 'c-pph', daysPostpartum: 5 },
    });
  });

  it('archives a cancelled case', async () => {
    vi.mocked(server.delete).mockResolvedValue(undefined);
    expect((await archiveBackendCase(stored())).cancelled).toBe(true);
    expect(server.delete).toHaveBeenCalledWith('/cases/case-1');
  });

  it('keeps the place look-ups for one working place, and loads them again after a switch', async () => {
    setWorkingPlaceId('oa-look-1');
    const before = vi.mocked(getBackendPlaceTree).mock.calls.length;
    const first = caseLookups();
    expect(caseLookups()).toBe(first);
    await first;
    expect(vi.mocked(getBackendPlaceTree).mock.calls.length).toBe(before + 1);

    setWorkingPlaceId('oa-look-2');
    const second = caseLookups();
    expect(second).not.toBe(first);
    await second;
    expect(vi.mocked(getBackendPlaceTree).mock.calls.length).toBe(before + 2);
    setWorkingPlaceId('');
  });
});
