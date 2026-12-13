import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/backendApi', () => ({ server: { get: vi.fn(), post: vi.fn() } }));

import { server } from '../../../api/backendApi';
import type { Location } from '../../../auth/locations';
import { claimEscalation, getAvailableEscalations, getMyEscalations, placeAt, reassignEscalated } from './escalationService';

const mocked = vi.mocked(server);

const places: Location[] = [
  { id: 'c1', name: 'TEST Uasin Gishu', type: 'county', parent: '' },
  { id: 's1', name: 'TEST Soy', type: 'sub-county', parent: 'TEST Uasin Gishu' },
  { id: 'f1', name: 'TEST Uasin Gishu Facility 10', type: 'facility', parent: 'TEST Soy' },
];

beforeEach(() => vi.resetAllMocks());

describe('escalated work for PCN Coordinators', () => {
  it('lists what is waiting and what is theirs, and claims one', async () => {
    mocked.get.mockResolvedValue([]);
    await getAvailableEscalations();
    await getMyEscalations();
    await claimEscalation('e1');
    expect(mocked.get).toHaveBeenCalledWith('/recommendation-escalations/available');
    expect(mocked.get).toHaveBeenCalledWith('/recommendation-escalations/my');
    expect(mocked.post).toHaveBeenCalledWith('/recommendation-escalations/e1/claim', {});
  });

  it('finds the place at each level from the facility', () => {
    expect(placeAt('facility', 'f1', places)).toEqual({ facilityId: 'f1' });
    expect(placeAt('sub-county', 'f1', places)).toEqual({ subCountyId: 's1' });
    expect(placeAt('county', 'f1', places)).toEqual({ countyId: 'c1' });
    expect(placeAt('facility', 'unknown', places)).toBeNull();
  });

  it('reassigns with the level, place, person, due date and reason', async () => {
    await reassignEscalated('a1', { level: 'sub-county', place: { subCountyId: 's1' }, personId: 'u7', dueDate: '2027-01-15', reason: 'Was overdue' });
    expect(mocked.post).toHaveBeenCalledWith('/recommendations/assignments/a1/reassign', {
      targetLevel: 'SUB_COUNTY',
      subCountyId: 's1',
      responsibleUserId: 'u7',
      dueDate: '2027-01-15',
      reason: 'Was overdue',
    });
  });

  it('leaves the completion date out when the work is not overdue', async () => {
    await reassignEscalated('a2', { level: 'facility', place: { facilityId: 'f1' }, personId: 'u7', reason: 'Not accepted in time' });
    expect(mocked.post).toHaveBeenCalledWith('/recommendations/assignments/a2/reassign', {
      targetLevel: 'FACILITY',
      facilityId: 'f1',
      responsibleUserId: 'u7',
      reason: 'Not accepted in time',
    });
  });
});
