// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../services/reportsService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/reportsService')>()),
  getReports: vi.fn(),
  downloadReport: vi.fn(),
}));

import DashboardPage from './DashboardPage';
import * as reportsService from '../services/reportsService';
import type { Reports } from '../services/reportsService';
import { CurrentUserContext, type CurrentUserValue } from '../../../context/currentUserContext';
import { makeUser } from '../../../test/fixtures';

function reportsWith(totalCases: number): Reports {
  return {
    overview: { totalCases, maternalDeaths: totalCases, perinatalDeaths: 0, nearMisses: 0, byStatus: [] },
    causes: { maternal: [], perinatal: [] },
    factors: { totalCases, factors: [] },
    recommendations: {
      total: 0,
      summary: { byAssignmentStatus: [], byTargetLevel: [], byClassification: [], byCompletionStatus: [] },
    },
    escalations: { total: 0, summary: { byType: [], byStatus: [] } },
    performance: {
      reviewPerformance: {
        totalCases,
        completedReviews: 0,
        pendingReviews: 0,
        averageTurnaroundHours: null,
        onTimeReviews: 0,
        lateReviews: 0,
        timelinessRate: null,
      },
      recommendationPerformance: {
        totalAssignments: 0,
        acceptedAssignments: 0,
        acceptanceRate: null,
        averageAcceptanceHours: null,
        verifiedAssignments: 0,
        verificationRate: null,
        averageVerifiedCompletionHours: null,
        overdueAssignments: 0,
      },
    },
    trends: { months: [] },
  };
}

function renderPage() {
  const user = makeUser({ role: 'PCN_COORDINATOR' });
  const value: CurrentUserValue = {
    currentUser: user,
    users: [user],
    locations: [],
    scope: new Set(),
    ready: true,
    setupFailed: false,
    reloadSetup: () => {},
    placeChoice: { places: [], chosen: null, choose: () => {} },
  };
  render(
    <CurrentUserContext.Provider value={value}>
      <DashboardPage />
    </CurrentUserContext.Provider>,
  );
}

const allCases = () => screen.getByText('All cases', { selector: 'dt' }).nextSibling?.textContent;

afterEach(cleanup);

describe('Reports page', () => {
  it('shows the backend figures, and no old figures while new filters load', async () => {
    let finish: (reports: Reports) => void = () => {};
    vi.mocked(reportsService.getReports)
      .mockResolvedValueOnce(reportsWith(7))
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    renderPage();

    expect(await screen.findByText('Maternal deaths')).toBeTruthy();
    expect(allCases()).toBe('7');

    fireEvent.change(screen.getByLabelText('Case type'), { target: { value: 'MATERNAL' } });
    expect(screen.queryByText('Maternal deaths')).toBeNull();
    expect(vi.mocked(reportsService.getReports).mock.calls[1][0]).toMatchObject({ caseType: 'MATERNAL' });

    finish(reportsWith(2));
    expect(await screen.findByText('Maternal deaths')).toBeTruthy();
    expect(allCases()).toBe('2');
  });
});
