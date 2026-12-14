// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const issue = (code: string, issueType: string, dateLogged: string, extra: object = {}) => ({
  id: code,
  code,
  issueType,
  loggedAt: 'TEST Facility 10',
  dateLogged,
  ...extra,
});

const issues = [
  issue('I-0003', 'maternal', '2026-12-10'),
  issue('I-0002', 'perinatal', '2026-12-07', { review: { completedAt: '2026-12-08' } }),
  issue('I-0001', 'near-miss', '2026-11-25', { cancelled: true }),
];
const recommendations = [
  { id: 'r1', issueId: 'I-0003', status: 'Open' },
  { id: 'r2', issueId: 'I-0002', status: 'Closed' },
];

vi.mock('../services/issueService', () => ({
  getIssues: () => Promise.resolve(issues),
  getStoredRecommendations: () => Promise.resolve(recommendations),
}));

vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({
    currentUser: { id: 'u1', fullName: 'Test Chair', permissions: [], level: 'facility' },
    locations: [{ id: 'l1', name: 'TEST Facility 10', type: 'facility' }],
    scope: new Set(['TEST Facility 10']),
  }),
}));

import IssuesPage from './IssuesPage';

afterEach(cleanup);

function renderPage() {
  render(
    <MemoryRouter>
      <IssuesPage />
    </MemoryRouter>,
  );
}

describe('Issues list', () => {
  it('counts each review tab and shows only that tab’s issues', async () => {
    renderPage();
    expect(await screen.findByRole('link', { name: 'I-0003' })).toBeTruthy();
    const tabs = within(screen.getByRole('tablist', { name: 'Review' }));
    expect(tabs.getByRole('tab', { name: /^All\s*3$/ }).getAttribute('aria-selected')).toBe('true');
    expect(tabs.getByRole('tab', { name: /^Waiting for review\s*1$/ })).toBeTruthy();
    expect(tabs.getByRole('tab', { name: /^Reviewed\s*1$/ })).toBeTruthy();
    expect(tabs.getByRole('tab', { name: /^Cancelled\s*1$/ })).toBeTruthy();

    fireEvent.click(tabs.getByRole('tab', { name: /^Reviewed\s*1$/ }));
    expect(screen.getByRole('link', { name: 'I-0002' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'I-0003' })).toBeNull();
  });

  it('shows the type as a tag and the date filters only when asked', async () => {
    renderPage();
    await screen.findByRole('link', { name: 'I-0003' });
    expect(within(screen.getByRole('table', { name: 'Issues' })).getByText('Near miss')).toBeTruthy();
    // Type and place sit under the code instead of in their own columns.
    expect(screen.queryByRole('columnheader', { name: /Logged at/ })).toBeNull();
    expect(within(screen.getByRole('table', { name: 'Issues' })).getAllByText(/TEST Facility 10/)).toHaveLength(3);
    expect(screen.queryByLabelText('Logged from')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /More filters/ }));
    expect(screen.getByLabelText('Logged from')).toBeTruthy();
  });
});
