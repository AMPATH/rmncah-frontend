// @vitest-environment jsdom
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const issue = {
  id: 'case-1',
  code: 'MPDSR-TEST-1',
  dateLogged: '2026-12-01',
  issueType: 'near-miss',
  setting: 'facility',
  loggedAt: 'TEST Facility 10',
  contributingFactors: ['1st delay: Poverty'],
};

vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({
    currentUser: { id: 'u1', fullName: 'Test Chair', permissions: ['mpdsr.case_reviews.create'] },
    users: [],
    locations: [],
    scope: new Set(['TEST Facility 10']),
  }),
}));
vi.mock('../services/issueService', () => ({
  getIssueByCode: vi.fn(async () => [issue]),
  getRecommendationsOfIssue: vi.fn(async () => []),
}));
vi.mock('../services/causeService', () => ({ getCausesOfDeath: vi.fn(async () => []), causeOptionsFor: () => [] }));
vi.mock('../services/contributingFactorService', () => ({
  emptyDelayLevels: [],
  getDelayLevels: vi.fn(async () => [
    { id: '1st', title: 'Personal or family', factors: ['Poverty'] },
    { id: '2nd', title: 'Access to skilled attendance', factors: ['Poor roads'] },
    { id: '3rd', title: 'Quality of care', factors: ['Staff shortage'] },
  ]),
}));
vi.mock('../services/backendAssignmentService', () => ({
  eligiblePeople: vi.fn(async () => ({ community: [], facility: [], 'sub-county': [], county: [] })),
}));

import ReviewCasePage from './ReviewCasePage';
import { loadReviewDraft, reviewDraftKey, saveReviewDraft } from '../utils/reviewDraft';

const key = reviewDraftKey('u1', 'MPDSR-TEST-1');

function openReview() {
  render(
    <StrictMode>
      <MemoryRouter initialEntries={['/issues/MPDSR-TEST-1/review']}>
        <Routes>
          <Route path="/issues/:code/review" element={<ReviewCasePage />} />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('refreshing a review', () => {
  it('carries on at the saved step, and Start over is offered without breaking the page', async () => {
    saveReviewDraft(key, {
      savedAt: '2026-12-09T10:00:00.000Z',
      step: 2,
      furthestStep: 2,
      reviewDate: '2026-12-09',
      changeCause: '',
      finalCause: '',
      factors: ['1st delay: Poverty', '2nd delay: Not applicable', '3rd delay: Staff shortage'],
      items: [],
    });
    openReview();
    expect(await screen.findByText('Carrying on where you left off')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start over' })).toBeTruthy();
    expect(screen.getByText(/Step 3 of/)).toBeTruthy();
  });

  it('keeps nothing until something changes, then keeps the change', async () => {
    openReview();
    expect(await screen.findByText(/Step 1 of/)).toBeTruthy();
    expect(screen.queryByText('Carrying on where you left off')).toBeNull();
    expect(loadReviewDraft(key)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Next|Continue/ }));
    expect(await screen.findByText(/Step 2 of/)).toBeTruthy();
    expect(loadReviewDraft(key)?.step).toBe(1);
  });

  it('comes back to the same step after going to another page', async () => {
    openReview();
    await screen.findByText(/Step 1 of/);
    fireEvent.click(screen.getByRole('button', { name: /Next|Continue/ }));
    expect(await screen.findByText(/Step 2 of/)).toBeTruthy();
    cleanup();
    openReview();
    expect(await screen.findByText(/Step 2 of/)).toBeTruthy();
    expect(screen.getByText('Carrying on where you left off')).toBeTruthy();
  });

  it('keeps the saved step even if a saved recommendation can no longer be changed', async () => {
    saveReviewDraft(key, {
      savedAt: '2026-12-09T10:00:00.000Z',
      step: 1,
      furthestStep: 1,
      reviewDate: '2026-12-09',
      changeCause: '',
      finalCause: '',
      factors: ['1st delay: Poverty', '2nd delay: Not applicable', '3rd delay: Not applicable'],
      items: [{ key: 'GONE-R9', code: 'GONE-R9', delay: '1st', startGap: '', startText: '', text: 'x', gap: '', classification: '', dueDate: '', responsiblePersonId: '', level: '' }],
    });
    openReview();
    expect(await screen.findByText(/Step 2 of/)).toBeTruthy();
    expect(screen.getByText('Carrying on where you left off')).toBeTruthy();
  });

  it('does not replace saved work just by opening the review', async () => {
    saveReviewDraft(key, {
      savedAt: '2026-12-09T10:00:00.000Z',
      step: 1,
      furthestStep: 1,
      reviewDate: '2026-12-09',
      changeCause: '',
      finalCause: '',
      factors: ['1st delay: Poverty'],
      items: [],
    });
    openReview();
    await screen.findByText(/Step 2 of/);
    expect(loadReviewDraft(key)?.savedAt).toBe('2026-12-09T10:00:00.000Z');
  });
});
