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
import { archiveBackendCase, caseLookups, caseUpdateBody, createBackendCase, getBackendCases } from './backendCaseService';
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
  contributingFactors: [{ contributingFactorId: 'f-poverty' }],
  createdAt: '2026-11-21T08:00:00.000Z',
  updatedAt: '2026-11-21T08:00:00.000Z',
};

const stored = (): StoredIssue => ({ ...issue, id: 'case-1', code: 'MPDSR-2026-0001', dateLogged: '2026-11-21' });

beforeEach(() => vi.clearAllMocks());

describe('cases on the backend', () => {
  it('reads cases as issues, with the place and factors by name', async () => {
    vi.mocked(server.getAll).mockResolvedValue([reply]);
    const [found] = await getBackendCases();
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

  it('logs a case with backend IDs', async () => {
    vi.mocked(server.post).mockResolvedValue(reply);
    const saved = await createBackendCase(issue);
    expect(server.post).toHaveBeenCalledWith(
      '/cases',
      expect.objectContaining({ facilityId: 'fac-1', contributingFactorIds: ['f-poverty'], caseType: 'MATERNAL' }),
    );
    expect(saved.code).toBe('MPDSR-2026-0001');
  });

  it('says what is missing instead of sending an incomplete case', async () => {
    await expect(createBackendCase({ ...issue, loggedAt: 'Somewhere unknown' })).rejects.toMatchObject({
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
});
