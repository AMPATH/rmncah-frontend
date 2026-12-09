// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

vi.mock('../../services/escalationService', async (original) => ({
  ...(await original<typeof import('../../services/escalationService')>()),
  getAvailableEscalations: vi.fn(),
  getMyEscalations: vi.fn(),
  claimEscalation: vi.fn(),
}));
vi.mock('../../../../components/shared/toast/toast', () => ({ showToast: vi.fn() }));

import * as escalations from '../../services/escalationService';
import { showToast } from '../../../../components/shared/toast/toast';
import CoordinatorOverdue from './CoordinatorOverdue';

const waiting = {
  id: 'e1',
  assignmentId: 'a1',
  type: 'OVERDUE' as const,
  escalatedAt: '2026-12-08T08:00:00Z',
  targetLevel: 'FACILITY',
  dueDate: '2026-12-07',
  facilityId: 'f1',
  facilityName: 'TEST Uasin Gishu Facility 10',
};
const claimed = {
  id: 'e1',
  assignmentId: 'a1',
  type: 'OVERDUE' as const,
  escalatedAt: '2026-12-08T08:00:00Z',
  recommendationId: 'r1',
  recommendation: 'abc',
  caseNumber: 'MPDSR-1',
  targetLevel: 'FACILITY',
  dueDate: '2026-12-07',
  responsibleUserId: 'u2',
  responsibleUserName: 'Test Facility Reporter',
};

function renderIt(canClaim = true) {
  render(
    <MemoryRouter>
      <CoordinatorOverdue canClaim={canClaim} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(escalations.getAvailableEscalations).mockResolvedValue([waiting]);
  vi.mocked(escalations.getMyEscalations).mockResolvedValue([]);
  vi.mocked(escalations.claimEscalation).mockResolvedValue(undefined);
});
afterEach(cleanup);

describe('overdue work for a PCN Coordinator', () => {
  it('shows work waiting for a coordinator and claims it', async () => {
    renderIt();
    expect(await screen.findByText('TEST Uasin Gishu Facility 10')).toBeTruthy();
    expect(screen.getByText('Was due 2026-12-07')).toBeTruthy();
    vi.mocked(escalations.getAvailableEscalations).mockResolvedValue([]);
    vi.mocked(escalations.getMyEscalations).mockResolvedValue([claimed]);
    fireEvent.click(screen.getByRole('button', { name: 'Claim' }));
    await waitFor(() => expect(escalations.claimEscalation).toHaveBeenCalledWith('e1'));
    expect(showToast).toHaveBeenCalledWith('Claimed. It is now in Yours to reassign.');
    expect(await screen.findByText('abc')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Reassign' }).getAttribute('href')).toBe('/actions/overdue/a1');
  });

  it('says when nothing is waiting or claimed', async () => {
    vi.mocked(escalations.getAvailableEscalations).mockResolvedValue([]);
    renderIt();
    expect(await screen.findByText('Nothing is waiting for a coordinator.')).toBeTruthy();
    expect(screen.getByText('You have no escalated work to reassign.')).toBeTruthy();
  });

  it('hides the waiting list without the claim permission', async () => {
    renderIt(false);
    expect(await screen.findByText('You have no escalated work to reassign.')).toBeTruthy();
    expect(screen.queryByText('Waiting for a coordinator')).toBeNull();
    expect(escalations.getAvailableEscalations).not.toHaveBeenCalled();
  });
});
