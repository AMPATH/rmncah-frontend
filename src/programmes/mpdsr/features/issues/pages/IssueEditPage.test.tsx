// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

vi.mock('../services/issueService', () => ({ getIssueByCode: vi.fn(), getStoredRecommendations: vi.fn() }));
vi.mock('../services/causeService', () => ({ getCausesOfDeath: vi.fn(), causeOptionsFor: () => [] }));
vi.mock('../services/contributingFactorService', () => ({
  getDelayLevels: vi.fn(),
  emptyDelayLevels: [],
}));
vi.mock('../services/issueEditService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/issueEditService')>()),
  editIssue: vi.fn(),
}));
vi.mock('../../../components/shared/toast/toast', () => ({ showToast: vi.fn() }));

import IssueEditPage from './IssueEditPage';
import * as issueService from '../services/issueService';
import * as causeService from '../services/causeService';
import * as factorService from '../services/contributingFactorService';
import * as editService from '../services/issueEditService';
import { CurrentUserContext, type CurrentUserValue } from '../../../context/currentUserContext';
import { makeIssue, makeUser } from '../../../test/fixtures';
import { getToday } from '../../../utils/dates';
import type { StoredIssue } from '../services/issueService';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const logger = makeUser({ id: 'u1' });
const today = getToday();

const nearMissCase = makeIssue({
  issueType: 'near-miss',
  dateLogged: today,
  loggedById: 'u1',
  nearMiss: {
    dateOfComplication: today,
    dateOfAdmission: today,
    dateOfDischarge: '',
    periodOfComplication: 'intrapartum',
    parity: '2',
    gestationWeeks: '38',
    clinicalSummary: 'Postpartum haemorrhage.',
  },
});

function renderEdit(issue: StoredIssue) {
  vi.mocked(issueService.getIssueByCode).mockResolvedValue([issue]);
  const value: CurrentUserValue = {
    currentUser: logger,
    signedInUser: logger,
    isActingAs: false,
    users: [logger],
    locations: [],
    scope: new Set([issue.loggedAt]),
    ready: true,
    setupFailed: false,
    setCurrentUserId: () => {},
    reloadSetup: () => {},
  };
  const router = createMemoryRouter(
    [
      { path: '/issues/:code/edit', element: <IssueEditPage /> },
      // Where saving goes back to.
      { path: '/issues/:code', element: <p>Issue page</p> },
    ],
    { initialEntries: [`/issues/${issue.code}/edit`] }
  );
  render(
    <CurrentUserContext.Provider value={value}>
      <RouterProvider router={router} />
    </CurrentUserContext.Provider>
  );
}

beforeEach(() => {
  vi.mocked(issueService.getStoredRecommendations).mockResolvedValue([]);
  vi.mocked(causeService.getCausesOfDeath).mockResolvedValue([]);
  vi.mocked(factorService.getDelayLevels).mockResolvedValue([]);
  vi.mocked(editService.editIssue).mockResolvedValue(nearMissCase);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('editing case fields', () => {
  it('saves a changed near-miss detail', async () => {
    renderEdit(nearMissCase);
    fireEvent.change(await screen.findByLabelText('Parity'), { target: { value: '3' } });
    expect(screen.getByText('Will change: Parity.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Reason for the change'), { target: { value: 'Parity was wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(editService.editIssue).toHaveBeenCalled());
    const changes = vi.mocked(editService.editIssue).mock.calls[0][2];
    expect(changes.nearMiss?.parity).toBe('3');
  });

  it('will not save a near miss with a bad parity', async () => {
    renderEdit(nearMissCase);
    fireEvent.change(await screen.findByLabelText('Parity'), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText('Reason for the change'), { target: { value: 'Fix' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Enter a whole number from 0 to 20')).toBeTruthy();
    expect(editService.editIssue).not.toHaveBeenCalled();
  });

  it('asks for the birth outcome on an older perinatal case', async () => {
    renderEdit(makeIssue({ issueType: 'perinatal', dateLogged: today, loggedById: 'u1', comments: 'Old note' }));
    fireEvent.change(await screen.findByLabelText('Comments (optional)'), { target: { value: 'New note' } });
    fireEvent.change(screen.getByLabelText('Reason for the change'), { target: { value: 'Fix' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Select the birth outcome')).toBeTruthy();
    expect(editService.editIssue).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Birth outcome'), { target: { value: 'stillbirth' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(editService.editIssue).toHaveBeenCalled());
    expect(vi.mocked(editService.editIssue).mock.calls[0][2].birthOutcome).toBe('stillbirth');
  });

  it('shows no case fields that do not belong to the issue type', async () => {
    renderEdit(makeIssue({ issueType: 'maternal', dateLogged: today, loggedById: 'u1' }));
    expect(await screen.findByText('Edit ISS-2026-0001')).toBeTruthy();
    expect(screen.queryByLabelText('Birth outcome')).toBeNull();
    expect(screen.queryByLabelText('Parity')).toBeNull();
  });
});
