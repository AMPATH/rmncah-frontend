// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const locations = [
  { id: 'c', name: 'Trans Nzoia', type: 'county', parent: '' },
  { id: 's', name: 'KIMININI', type: 'sub-county', parent: 'Trans Nzoia' },
  { id: 'f1', name: 'TEST Facility 10', type: 'facility', parent: 'KIMININI' },
];

vi.mock('../../../utils/dates', async (original) => ({
  ...(await original<typeof import('../../../utils/dates')>()),
  getToday: () => '2026-12-14',
}));
vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({
    currentUser: { id: 'u1', fullName: 'Test Lead', role: 'SUBCOUNTY_COORDINATOR', level: 'sub-county', assignedLocations: ['KIMININI'], permissions: [] },
    users: [],
    locations,
    scope: new Set(['KIMININI', 'TEST Facility 10']),
    ready: true,
    placeChoice: { places: [], chosen: null, choose: () => {} },
  }),
}));
const issue = (id: string, issueType: string, dateLogged: string) => ({ id, code: id, issueType, dateLogged, loggedAt: 'TEST Facility 10', contributingFactors: [] });
vi.mock('../../issues/services/issueService', () => ({
  getIssues: () =>
    Promise.resolve([issue('i1', 'maternal', '2026-12-10'), issue('i2', 'maternal', '2026-11-03'), issue('i3', 'perinatal', '2026-12-02')]),
  getStoredRecommendations: () =>
    Promise.resolve([
      { id: 'r1', code: 'R1', issueId: 'i1', status: 'Overdue', dueDate: '2026-12-01', responsiblePersonId: 'u2', timesRedone: 0 },
      { id: 'r2', code: 'R2', issueId: 'i3', status: 'Open', dueDate: '2026-12-16', responsiblePersonId: 'u2', timesRedone: 0 },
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

import OverviewPage from './OverviewPage';

function renderPage() {
  render(
    <MemoryRouter>
      <OverviewPage />
    </MemoryRouter>,
  );
}

const card = (name: string) => within(screen.getByRole('region', { name: `${name} summary` }));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('Overview', () => {
  it('shows what needs action, each tile opening its list', async () => {
    renderPage();
    const overdue = await screen.findByRole('link', { name: /Overdue/ });
    expect(overdue.getAttribute('href')).toBe('/recommendations?focus=overdue');
    expect(overdue.textContent).toContain('1');
    expect(screen.getByRole('link', { name: /Due in the next 7 days/ }).textContent).toContain('1');
  });

  it('counts the chosen period, compares it, and remembers the choice', async () => {
    renderPage();
    await screen.findByRole('region', { name: 'Maternal deaths summary' });
    expect(card('Maternal deaths').getByText('1')).toBeTruthy();
    expect(card('Maternal deaths').getByText('Same as last month')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Last 3 months' }));
    expect(card('Maternal deaths').getByText('2')).toBeTruthy();
    expect(card('Maternal deaths').getByText('▲ 2 more than the 3 months before')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Last 3 months' }).getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('mpdsr.overview.period')).toBe('last-3-months');
    expect(screen.getByText('Last 3 months, highest first')).toBeTruthy();
  });

  it('switches the monthly graph between bars and lines', async () => {
    renderPage();
    const bars = await screen.findByRole('button', { name: 'Bars' });
    expect(bars.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('img', { name: 'Issues by month, shown as bars' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lines' }));
    expect(screen.getByRole('img', { name: 'Issues by month, shown as lines' })).toBeTruthy();
    expect(localStorage.getItem('mpdsr.overview.monthlyView')).toBe('lines');
  });

  it('names each slice of the status pie with its share', async () => {
    renderPage();
    const pie = within(await screen.findByRole('region', { name: 'Recommendations by status' }));
    expect(pie.getAllByRole('listitem').map((item) => item.textContent)).toContain('Overdue: 1 (50%)');
    expect(pie.getAllByRole('listitem').map((item) => item.textContent)).toContain('Open: 1 (50%)');
  });
});
