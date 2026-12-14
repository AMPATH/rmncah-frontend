// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';

let status = 'In progress';
let dueDate = '2026-12-24';

vi.mock('../hooks/useRecommendation', () => ({
  useRecommendation: () => ({
    recommendation: {
      id: 'r1',
      code: 'R-0031',
      issueId: 'i1',
      issueCode: 'I-0012',
      text: 'Set up an emergency blood donor list',
      level: 'facility',
      classification: 'immediate',
      dueDate,
      dateLogged: '2026-12-10',
      status,
      timesRedone: 0,
      responsiblePersonId: 'u1',
    },
    issue: { id: 'i1', issueType: 'maternal', loggedAt: 'TEST Facility 10' },
    events: [],
    evidence: [],
    loading: false,
    failed: false,
    error: null,
  }),
}));

vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({
    currentUser: { id: 'u2', fullName: 'Test Viewer', permissions: [], level: 'facility' },
    users: [{ id: 'u1', fullName: 'Test Chair', cadre: 'Nursing officer' }],
  }),
}));

vi.mock('../../../utils/dates', async (original) => ({
  ...(await original<typeof import('../../../utils/dates')>()),
  getToday: () => '2026-12-11',
}));

import RecommendationDetailPage from './RecommendationDetailPage';

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/recommendations/R-0031']}>
      <Routes>
        <Route path="/recommendations/:code" element={<RecommendationDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  status = 'In progress';
  dueDate = '2026-12-24';
});
afterEach(cleanup);

describe('Recommendation detail', () => {
  it('shows the text, the steps, the next step and the days left', () => {
    renderPage();
    expect(screen.getByText('Set up an emergency blood donor list')).toBeTruthy();
    // The back link and the linked issue both open the issue.
    for (const link of screen.getAllByRole('link', { name: 'I-0012' })) {
      expect(link.getAttribute('href')).toBe('/issues/I-0012');
    }
    const steps = within(screen.getByRole('region', { name: 'Progress' })).getAllByRole('listitem');
    expect(steps.map((step) => step.textContent)).toEqual([
      'Pending review, done',
      'Open, done',
      '3In progress, current step',
      '4Pending approval, not yet',
      '5Closed, not yet',
    ]);
    expect(screen.getByRole('region', { name: 'Next step' })).toBeTruthy();
    expect(screen.getByText(/13 days left/)).toBeTruthy();
    expect(screen.getByText(/Maternal · TEST Facility 10/)).toBeTruthy();
  });

  it('marks an overdue recommendation on the In progress step and in the due date', () => {
    status = 'Overdue';
    dueDate = '2026-12-08';
    renderPage();
    const steps = within(screen.getByRole('region', { name: 'Progress' }));
    expect(steps.getByText('Overdue')).toBeTruthy();
    expect(screen.getByText(/3 days overdue/)).toBeTruthy();
  });
});
