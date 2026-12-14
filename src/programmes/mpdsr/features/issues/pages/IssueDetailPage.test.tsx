// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';

const issue = {
  id: 'I-0012',
  code: 'I-0012',
  issueType: 'maternal',
  loggedAt: 'TEST Facility 10',
  dateLogged: '2026-12-10',
  dateOfNotification: '2026-12-10',
  dateOfDeath: '2026-12-09',
  contributingFactors: ['Delay in seeking care'],
};
const recommendation = (code: string, status: string) => ({
  id: code,
  code,
  issueId: 'I-0012',
  issueCode: 'I-0012',
  text: `Text of ${code}`,
  level: 'facility',
  dueDate: '2026-12-24',
  status,
  timesRedone: 0,
});

vi.mock('../services/issueService', () => ({
  getIssueByCode: () => Promise.resolve([issue]),
  getRecommendationsOfIssue: () =>
    Promise.resolve([recommendation('R-0031', 'Open'), recommendation('R-0032', 'Closed')]),
  toTableRow: (item: { code: string }) => ({ ...item, id: item.code }),
}));

vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({
    currentUser: { id: 'u1', fullName: 'Test Chair', permissions: [], level: 'facility' },
    users: [],
    scope: new Set(['TEST Facility 10']),
  }),
}));

import IssueDetailPage from './IssueDetailPage';

afterEach(cleanup);

describe('Issue detail', () => {
  it('shows where the case stands, with a link back to the list', async () => {
    render(
      <MemoryRouter initialEntries={['/issues/I-0012']}>
        <Routes>
          <Route path="/issues/:code" element={<IssueDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    const progress = within(await screen.findByRole('region', { name: 'Progress' }));
    const steps = progress.getAllByRole('listitem').map((item) => item.textContent);
    expect(steps).toEqual([
      'Logged, done2026-12-10',
      'Notified, done2026-12-10',
      '3Reviewed, not yetWaiting',
      '4Recommendations closed, not yet1 of 2',
    ]);
    expect(screen.getByRole('link', { name: 'Issues' }).getAttribute('href')).toBe('/issues');
  });
});
