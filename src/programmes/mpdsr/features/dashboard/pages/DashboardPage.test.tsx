// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../services/reportsService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/reportsService')>()),
  getReports: vi.fn(),
}));
vi.mock('../utils/downloadPdf', () => ({ downloadPdf: vi.fn() }));
vi.mock('../utils/downloadExcel', () => ({ downloadExcel: vi.fn() }));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

import DashboardPage from './DashboardPage';
import * as reportsService from '../services/reportsService';
import type { Reports } from '../services/reportsService';
import { CurrentUserContext, type CurrentUserValue } from '../../../context/currentUserContext';
import { makeUser } from '../../../test/fixtures';
import { downloadPdf } from '../utils/downloadPdf';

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

function renderPage(locations: CurrentUserValue['locations'] = []) {
  const user = makeUser({ role: 'PCN_COORDINATOR' });
  const value: CurrentUserValue = {
    currentUser: user,
    users: [user],
    locations,
    scope: new Set(locations.map((location) => location.name)),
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

const allCases = () => within(screen.getByRole('region', { name: 'All cases' })).getByText(/^\d+$/).textContent;

afterEach(cleanup);

describe('Reports page', () => {
  it('shows the backend figures, and no old figures while new filters load', async () => {
    let finish: (reports: Reports) => void = () => {};
    vi.mocked(reportsService.getReports)
      .mockResolvedValueOnce(reportsWith(7))
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    renderPage();

    expect(await screen.findByRole('region', { name: 'All cases' })).toBeTruthy();
    expect(allCases()).toBe('7');

    fireEvent.change(screen.getByLabelText('Case type'), { target: { value: 'MATERNAL' } });
    expect(screen.queryByRole('region', { name: 'All cases' })).toBeNull();
    expect(vi.mocked(reportsService.getReports).mock.calls[1][0]).toMatchObject({ caseType: 'MATERNAL' });

    finish(reportsWith(2));
    expect(await screen.findByRole('region', { name: 'All cases' })).toBeTruthy();
    expect(allCases()).toBe('2');
  });

  it('clears the filters with one button', async () => {
    vi.mocked(reportsService.getReports).mockResolvedValue(reportsWith(3));
    renderPage();
    const clear = await screen.findByRole('button', { name: 'Clear filters' });
    expect((clear as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'this-year' } });
    expect((clear as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(clear);
    expect((screen.getByLabelText('Period') as HTMLSelectElement).value).toBe('');
  });

  it('downloads a PDF with a chart for each part of the page', async () => {
    vi.mocked(reportsService.getReports).mockResolvedValue(reportsWith(5));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Download' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'PDF' }));
    await waitFor(() => expect(downloadPdf).toHaveBeenCalled());
    const file = vi.mocked(downloadPdf).mock.calls[0][0];
    expect(file.fileName).toMatch(/^mpdsr-report-\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(file.details[1]).toBe('All your places · All case types · All time');
    const charted = file.sections.filter((section) => section.chart).map((section) => section.title);
    expect(charted).toEqual([
      'Summary',
      'Cases by month',
      'Cases by status',
      'Top contributing factors',
      'Maternal causes of death',
      'Perinatal causes of death',
      'Recommendations by status',
      'Close-out',
      'Recommendations by classification',
      'Recommendations by level of implementation',
      'Escalations by reason',
      'Escalations by status',
    ]);
  });

  it("offers only places in the person's area, each box narrowed by the one above", async () => {
    vi.mocked(reportsService.getReports).mockResolvedValue(reportsWith(1));
    renderPage([
      { id: 'c1', name: 'Trans Nzoia', type: 'county', parent: '' },
      { id: 's1', name: 'KIMININI', type: 'sub-county', parent: 'Trans Nzoia' },
      { id: 's2', name: 'KWANZA', type: 'sub-county', parent: 'Trans Nzoia' },
      { id: 'f1', name: 'TEST Facility 10', type: 'facility', parent: 'KIMININI' },
      { id: 'f2', name: 'TEST Facility 11', type: 'facility', parent: 'KIMININI' },
      { id: 'f3', name: 'TEST Facility 20', type: 'facility', parent: 'KWANZA' },
    ]);
    await screen.findByRole('region', { name: 'All cases' });
    // One county: nothing to choose, so no County box.
    expect(screen.queryByLabelText('County')).toBeNull();
    const options = () => [...(screen.getByLabelText('Facility') as HTMLSelectElement).options].map((option) => option.text);
    expect(options()).toEqual(['All facilities', 'TEST Facility 10', 'TEST Facility 11', 'TEST Facility 20']);

    fireEvent.change(screen.getByLabelText('Sub-county'), { target: { value: 's1' } });
    expect(options()).toEqual(['All facilities', 'TEST Facility 10', 'TEST Facility 11']);
    fireEvent.change(screen.getByLabelText('Facility'), { target: { value: 'f2' } });

    // Another sub-county clears the facility, and a sub-county with one facility has no Facility box.
    fireEvent.change(screen.getByLabelText('Sub-county'), { target: { value: 's2' } });
    expect(screen.queryByLabelText('Facility')).toBeNull();
    expect(vi.mocked(reportsService.getReports).mock.calls.at(-1)?.[0]).not.toHaveProperty('facilityId', 'f2');
  });
});
