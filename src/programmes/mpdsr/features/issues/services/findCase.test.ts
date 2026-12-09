import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/backendApi', () => ({ server: { getAll: vi.fn() } }));

import { server } from '../../../api/backendApi';
import { findBackendCaseId } from './backendCaseService';

const mocked = vi.mocked(server);

beforeEach(() => vi.resetAllMocks());

describe('finding a case by its number', () => {
  it('searches for the number instead of loading every case, and takes the exact match', async () => {
    mocked.getAll.mockResolvedValue([
      { id: 'c10', caseNumber: 'MPDSR-10', status: 'SUBMITTED' },
      { id: 'c1', caseNumber: 'MPDSR-1', status: 'SUBMITTED' },
    ]);
    expect(await findBackendCaseId('MPDSR-1')).toBe('c1');
    expect(mocked.getAll).toHaveBeenCalledWith('/cases', { search: 'MPDSR-1' });
  });

  it('leaves out drafts and unknown numbers', async () => {
    mocked.getAll.mockResolvedValue([{ id: 'd1', caseNumber: 'MPDSR-2', status: 'DRAFT' }]);
    expect(await findBackendCaseId('MPDSR-2')).toBeUndefined();
    expect(await findBackendCaseId('MPDSR-404')).toBeUndefined();
  });
});
