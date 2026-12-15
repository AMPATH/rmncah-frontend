// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const chair = {
  id: 'u1',
  fullName: 'Test Chair',
  role: 'FACILITY_CHAIR',
  level: 'facility',
  assignedLocations: ['TEST Facility 10'],
  permissions: ['mpdsr.cases.read'],
};

// The Overview's charts draw with SVG measurements jsdom doesn't have, so they are left out here.
vi.mock('../../overview/components/OverviewCharts', () => ({
  TypeDonut: () => null,
  StatusDonut: () => null,
  MonthlyBars: () => null,
  PlaceBars: () => null,
}));

vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({
    currentUser: chair,
    users: [chair],
    locations: [{ id: 'f1', name: 'TEST Facility 10', type: 'facility', parent: '' }],
    scope: new Set(['TEST Facility 10']),
    ready: true,
    placeChoice: { chosen: { organizationAssignmentId: 'oa-1' } },
  }),
}));
vi.mock('../../issues/services/issueService', async (original) => ({
  ...(await original<typeof import('../../issues/services/issueService')>()),
  getIssues: vi.fn(async () => [
    { id: 'case-1', code: 'MPDSR-TEST-1', dateLogged: '2026-12-01', issueType: 'maternal', setting: 'facility', loggedAt: 'TEST Facility 10', loggedById: 'u2' },
  ]),
  getStoredRecommendations: vi.fn(async () => [
    {
      id: 'r1',
      code: 'MPDSR-TEST-1-R1',
      issueId: 'case-1',
      issueCode: 'MPDSR-TEST-1',
      gap: '1st delay: Poverty',
      text: 'Train the staff',
      status: 'Open',
      dueDate: '2027-01-15',
      timesRedone: 0,
      dateLogged: '2026-12-01',
      classification: 'Short term',
      level: 'Facility',
      responsiblePersonId: 'u1',
      dateOfCompletion: '',
    },
  ]),
}));

import RecommendationsListPage from './RecommendationsListPage';
import OverviewPage from '../../overview/pages/OverviewPage';

function show(page: JSX.Element, path = '/') {
  render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>);
}

afterEach(cleanup);

describe('the Recommendations page', () => {
  it('lists the recommendations with the items needing action', async () => {
    show(<RecommendationsListPage />);
    expect(await screen.findByRole('heading', { name: 'Recommendations', level: 1 })).toBeTruthy();
    expect(await screen.findByText('Train the staff')).toBeTruthy();
    expect(screen.getByText('Items needing action')).toBeTruthy();
  });

  it('opens showing only one kind of item when a link asks for it', async () => {
    show(<RecommendationsListPage />, '/recommendations?focus=overdue');
    expect(await screen.findByText('Showing: Overdue')).toBeTruthy();
    cleanup();
    show(<RecommendationsListPage />, '/recommendations?focus=nonsense');
    await screen.findByText('Items needing action');
    expect(screen.queryByText(/^Showing:/)).toBeNull();
  });

  it('is no longer on the Overview', async () => {
    show(<OverviewPage />);
    expect(await screen.findByRole('heading', { name: 'Overview', level: 1 })).toBeTruthy();
    expect(screen.queryByText('Items needing action')).toBeNull();
    expect(screen.queryByText('Train the staff')).toBeNull();
  });
});
