import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../app/auth/services/authApi', async (original) => ({
  ...(await original<typeof import('../../../app/auth/services/authApi')>()),
  backendRequest: vi.fn(),
}));

import { AuthError, backendRequest } from '../../../app/auth/services/authApi';
import { getBackendPlaceTree, setOwnPlaces } from './backendLocations';

const lists: Record<string, unknown[]> = {
  '/counties': [{ id: 'c1', name: 'Trans Nzoia' }],
  '/sub-counties': [{ id: 's1', name: 'KIMININI', countyId: 'c1' }],
  '/facilities/mpdsr': [{ id: 'f1', name: 'TEST Facility 10', subCountyId: 's1' }],
  '/community-units/mpdsr': [],
};

function answer(refused: string[]) {
  vi.mocked(backendRequest).mockImplementation(async (path: string) => {
    const list = path.split('?')[0];
    if (refused.includes(list)) throw new AuthError(403, 'Forbidden resource');
    return { data: lists[list], meta: { totalPages: 1 } } as never;
  });
}

const own = [{ id: 'f9', name: 'TEST Facility 99', type: 'facility' as const, parent: '' }];

beforeEach(() => {
  vi.mocked(backendRequest).mockReset();
  setOwnPlaces([]);
});

describe('place lists', () => {
  it('builds the tree when every list loads', async () => {
    answer([]);
    const tree = await getBackendPlaceTree();
    expect(tree.problem).toBeUndefined();
    expect(tree.locations.map((place) => place.name)).toEqual(['Trans Nzoia', 'KIMININI', 'TEST Facility 10']);
  });

  it('keeps the lists that loaded and adds the own places when one is refused', async () => {
    answer(['/facilities/mpdsr', '/community-units/mpdsr']);
    setOwnPlaces(own);
    const tree = await getBackendPlaceTree();
    expect(tree.locations.map((place) => place.name)).toEqual(['Trans Nzoia', 'KIMININI', 'TEST Facility 99']);
    expect((tree.problem as AuthError).status).toBe(403);
  });

  it('fails only when there is nothing to show', async () => {
    answer(['/facilities/mpdsr']);
    await expect(getBackendPlaceTree()).rejects.toMatchObject({ status: 403 });
  });
});
