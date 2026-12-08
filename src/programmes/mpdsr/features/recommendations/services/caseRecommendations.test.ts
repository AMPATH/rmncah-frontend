import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/backendApi', () => ({
  server: { get: vi.fn(), getAll: vi.fn() },
}));
vi.mock('../../issues/services/backendCaseService', () => ({ caseLookups: vi.fn(async () => ({ factors: [] })) }));
vi.mock('../../../auth/backendLocations', () => ({ getBackendPlaceTree: vi.fn(async () => ({ locations: [] })) }));

import { server } from '../../../api/backendApi';
import { getBackendRecommendationsOfCase } from './backendRecommendationService';

const mocked = vi.mocked(server);

beforeEach(() => vi.resetAllMocks());

describe("one case's recommendations", () => {
  it('loads only the case with that number, not every case', async () => {
    mocked.getAll.mockResolvedValue([
      { id: 'c1', caseNumber: 'MPDSR-1', status: 'SUBMITTED', createdAt: '2026-12-01T00:00:00Z' },
      { id: 'c2', caseNumber: 'MPDSR-10', status: 'SUBMITTED', createdAt: '2026-12-01T00:00:00Z' },
    ]);
    mocked.get.mockImplementation(async (path: string) => {
      if (path === '/recommendations/cases/c1') return [{ id: 'r1', recommendation: 'Train staff', isActive: true, caseContributingFactorId: 'f1' }];
      return null;
    });

    const list = await getBackendRecommendationsOfCase('MPDSR-1');

    expect(mocked.getAll).toHaveBeenCalledWith('/cases', { search: 'MPDSR-1' });
    expect(mocked.get).not.toHaveBeenCalledWith('/recommendations/cases/c2');
    expect(list.map((item) => item.code)).toEqual(['MPDSR-1-R1']);
  });

  it('gives nothing when no case has that number', async () => {
    mocked.getAll.mockResolvedValue([]);
    expect(await getBackendRecommendationsOfCase('MPDSR-404')).toEqual([]);
    expect(mocked.get).not.toHaveBeenCalled();
  });
});
