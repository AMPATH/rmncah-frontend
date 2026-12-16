// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';

const locations = [
  { id: 'c', name: 'Trans Nzoia', type: 'county', parent: '' },
  { id: 's', name: 'KIMININI', type: 'sub-county', parent: 'Trans Nzoia' },
  { id: 'f1', name: 'TEST Facility 10', type: 'facility', parent: 'KIMININI' },
  { id: 'u1', name: 'TEST CU 1', type: 'community-unit', parent: 'TEST Facility 10' },
  { id: 'u2', name: 'TEST CU 2', type: 'community-unit', parent: 'TEST Facility 10' },
];
const user = { current: { id: 'u1', fullName: 'Test Reporter', role: 'FACILITY_REPORTER', permissions: [] as string[] } };

vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({
    currentUser: user.current,
    users: [],
    locations,
    scope: new Set(locations.map((location) => location.name)),
  }),
}));
vi.mock('../services/issueService', () => ({
  getIssues: () => Promise.resolve([]),
  createIssueWithRecommendations: vi.fn(),
}));
vi.mock('../services/causeService', () => ({
  getCausesOfDeath: () => Promise.resolve([]),
  causeOptionsFor: () => [],
}));
vi.mock('../services/contributingFactorService', () => ({
  emptyDelayLevels: [],
  getDelayLevels: () =>
    Promise.resolve([
      { id: '1st', title: 'Personal or family', factors: ['Poverty'] },
      { id: '2nd', title: 'Access to skilled attendance', factors: ['Poor roads'] },
      { id: '3rd', title: 'Quality of care', factors: ['Staff shortage'] },
    ]),
}));

window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

import LogIssuePage from './LogIssuePage';
import { draftKeyFor } from '../utils/logIssueDraft';

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/issues/new']}>
      <Routes>
        <Route path="/issues/new" element={<LogIssuePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const stepNames = () => within(screen.getByRole('navigation', { name: 'Steps' })).getAllByRole('button').map((button) => button.textContent);

beforeEach(() => {
  localStorage.clear();
  user.current = { id: 'u1', fullName: 'Test Reporter', role: 'FACILITY_REPORTER', permissions: [] };
});
afterEach(cleanup);

describe('Log issue', () => {
  it('shows a fixed place above the steps instead of a Location step', () => {
    renderPage();
    expect(screen.getByText('TEST Facility 10')).toBeTruthy();
    expect(screen.getByText(/KIMININI, Trans Nzoia/)).toBeTruthy();
    expect(stepNames()).toEqual(['1Case', '2Delays and cause', '3Dates', '4Recommendations', '5Review']);
    expect(screen.queryByLabelText('Setting')).toBeNull();
    expect(screen.getByRole('heading', { name: '1. Case' })).toBeTruthy();
  });

  it('asks for the issue type with tiles, and shows the choice so far', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Choose the issue type')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: /Maternal/ }));
    expect((screen.getByRole('radio', { name: /Maternal/ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByText('Choose the issue type')).toBeNull();
    expect(within(screen.getByRole('complementary', { name: 'So far' })).getByText('Maternal')).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Near miss/ })).toBeTruthy();
  });

  it('asks a CHP with more than one place where on the first step', () => {
    user.current = { id: 'u2', fullName: 'Test CHP', role: 'CHP', permissions: [] };
    renderPage();
    expect(screen.queryByText(/Logging at/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Logged at'), { target: { value: 'TEST CU 2' } });
    expect(screen.getByText('TEST CU 2', { selector: 'strong' })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: /Near miss/ })).toBeNull();
  });

  it('continues a draft saved before Location stopped being a step at the same step', () => {
    localStorage.setItem(
      draftKeyFor('u1'),
      JSON.stringify({
        savedAt: '2026-12-14T08:00:00Z',
        step: 2,
        furthestStep: 2,
        setting: 'facility',
        loggedAt: 'TEST Facility 10',
        issueType: 'maternal',
        dateOfBirth: '1995-03-02',
        gender: 'female',
        causeOfDeath: '',
        periodOfDeath: '',
        gestationWeeks: '',
        daysPostpartum: '',
        dateOfDeath: '',
        dateOfNotification: '',
        selectedFactors: [],
        comments: '',
      }),
    );
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Continue draft' }));
    expect(screen.getByRole('heading', { name: '2. Delays and cause' })).toBeTruthy();
  });
});
