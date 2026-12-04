import { describe, expect, it } from 'vitest';
import { duration, monthLabel, reportPanels, share, trendRows } from './reportPanels';
import { reportQuery } from '../services/reportsService';
import type { Reports } from '../services/reportsService';

const noFilters = { county: '', subCounty: '', facility: '', caseType: '', status: '', period: '' };

function makeReports(): Reports {
  return {
    overview: {
      totalCases: 5,
      maternalDeaths: 2,
      perinatalDeaths: 2,
      nearMisses: 1,
      byStatus: [
        { status: 'DRAFT', count: 0 },
        { status: 'NOTIFIED', count: 3 },
        { status: 'CLOSED', count: 2 },
      ],
    },
    causes: {
      maternal: [{ causeId: 'c1', code: 'JA43', description: 'Postpartum haemorrhage', count: 2 }],
      perinatal: [],
    },
    factors: {
      totalCases: 5,
      factors: [
        { factorId: 'f1', factorName: 'Staff shortage', delayLevel: 'THIRD', caseCount: 1 },
        { factorId: 'f2', factorName: 'Lack of transport', delayLevel: 'SECOND', caseCount: 3 },
      ],
    },
    recommendations: {
      total: 4,
      summary: {
        byAssignmentStatus: [{ status: 'PENDING_ACCEPTANCE', count: 4 }],
        byTargetLevel: [{ targetLevel: 'SUB_COUNTY', count: 4 }],
        byClassification: [{ classification: 'LONG_TERM', count: 4 }],
        byCompletionStatus: [{ completionStatus: 'NO_SUBMISSION', count: 4 }],
      },
    },
    escalations: {
      total: 1,
      summary: { byType: [{ type: 'UNACCEPTED', count: 1 }], byStatus: [{ status: 'OPEN', count: 1 }] },
    },
    performance: {
      reviewPerformance: {
        totalCases: 5,
        completedReviews: 4,
        pendingReviews: 1,
        averageTurnaroundHours: 72,
        onTimeReviews: 3,
        lateReviews: 1,
        timelinessRate: 75,
      },
      recommendationPerformance: {
        totalAssignments: 4,
        acceptedAssignments: 0,
        acceptanceRate: 0,
        averageAcceptanceHours: null,
        verifiedAssignments: 0,
        verificationRate: 0,
        averageVerifiedCompletionHours: null,
        overdueAssignments: 0,
      },
    },
    trends: { months: [] },
  };
}

function panel(title: string) {
  const found = reportPanels(makeReports()).find((item) => item.title === title);
  if (!found) throw new Error(`no panel ${title}`);
  return found;
}

describe('reportPanels', () => {
  it('counts cases by type', () => {
    expect(panel('Cases by type').rows).toEqual([
      { label: 'Maternal deaths', value: 2 },
      { label: 'Perinatal deaths', value: 2 },
      { label: 'Near misses', value: 1 },
      { label: 'All cases', value: 5 },
    ]);
  });

  it('names statuses in plain words and leaves drafts out', () => {
    expect(panel('Cases by status').rows).toEqual([
      { label: 'Waiting for review', value: 3 },
      { label: 'Closed', value: 2 },
    ]);
  });

  it('lists factors with the most cases first, with their delay', () => {
    expect(panel('Top contributing factors').rows[0]).toEqual({ label: '2nd delay · Lack of transport', value: 3 });
  });

  it('says when no cause has been set', () => {
    expect(panel('Perinatal causes of death').rows).toEqual([{ label: 'None recorded', value: 0 }]);
    expect(panel('Maternal causes of death').rows).toEqual([{ label: 'JA43 · Postpartum haemorrhage', value: 2 }]);
  });

  it('labels recommendation figures', () => {
    expect(panel('Recommendations by status').rows).toEqual([{ label: 'Pending acceptance', value: 4 }]);
    expect(panel('By level of implementation').rows).toEqual([{ label: 'Sub-county', value: 4 }]);
    expect(panel('Close-out').rows).toEqual([{ label: 'Not yet closed out', value: 4 }]);
    expect(panel('Escalations by reason').rows).toEqual([{ label: 'Not accepted in time', value: 1 }]);
  });

  it('shows review timeliness and times', () => {
    const rows = panel('Case reviews').rows;
    expect(rows).toContainEqual({ label: 'Average time to review', value: '3.0 days' });
    expect(rows).toContainEqual({ label: 'Reviewed on time', value: '3 of 4 (75%)' });
    expect(panel('Recommendation performance').rows).toContainEqual({ label: 'Average time to acceptance', value: '—' });
  });
});

describe('number formats', () => {
  it('shows hours, then days from two days', () => {
    expect(duration(null)).toBe('—');
    expect(duration(5)).toBe('5.0 hours');
    expect(duration(60)).toBe('2.5 days');
  });

  it('shows a share only when there is something to count', () => {
    expect(share(0, 0, null)).toBe('—');
    expect(share(1, 3, 33.33)).toBe('1 of 3 (33%)');
  });
});

describe('trendRows', () => {
  it('shows the last 12 months, newest first', () => {
    const months = Array.from({ length: 14 }, (_, index) => ({
      period: `2026-${String((index % 12) + 1).padStart(2, '0')}`.replace(/^2026/, index < 12 ? '2025' : '2026'),
      totalCases: index,
      byType: [{ caseType: 'MATERNAL', count: index }],
    }));
    const rows = trendRows(months);
    expect(rows).toHaveLength(12);
    expect(rows[0]).toMatchObject({ month: 'Feb 2026', total: 13, maternal: 13, perinatal: 0, nearMiss: 0 });
    expect(monthLabel('2026-11')).toBe('Nov 2026');
  });
});

describe('reportQuery', () => {
  it('sends only the filters that are set', () => {
    expect(reportQuery(noFilters, '2026-12-04')).toEqual({
      countyId: undefined,
      subCountyId: undefined,
      facilityId: undefined,
      caseType: undefined,
      status: undefined,
      fromDate: undefined,
      toDate: undefined,
    });
  });

  it('turns the period into dates and sends places by ID', () => {
    expect(reportQuery({ ...noFilters, facility: 'fac-1', caseType: 'MATERNAL', period: 'this-month' }, '2026-12-04')).toMatchObject({
      facilityId: 'fac-1',
      caseType: 'MATERNAL',
      fromDate: '2026-12-01',
      toDate: '2026-12-04',
    });
  });
});
