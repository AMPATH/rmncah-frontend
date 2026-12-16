import { describe, expect, it } from 'vitest';
import type { StoredIssue, StoredRecommendation } from '../../issues/services/issueService';
import { actionCounts, axisFor, monthlySeries, overviewPeriod, percentages, pieLayout, typeFigures } from './overviewPeriods';

const issue = (id: string, issueType: string, dateLogged: string) => ({ id, issueType, dateLogged }) as unknown as StoredIssue;
const rec = (status: string, dueDate: string) => ({ code: status + dueDate, status, dueDate }) as unknown as StoredRecommendation;
const today = '2026-12-14';

describe('overview periods', () => {
  it('compares each period with the whole one before it', () => {
    expect(overviewPeriod('this-week', today)).toMatchObject({ from: '2026-12-14', to: today, before: { from: '2026-12-07', to: '2026-12-13', label: 'last week' } });
    expect(overviewPeriod('this-month', today)).toMatchObject({ from: '2026-12-01', before: { from: '2026-11-01', to: '2026-11-30', label: 'last month' } });
    expect(overviewPeriod('last-3-months', today)).toMatchObject({ from: '2026-10-01', before: { from: '2026-07-01', to: '2026-09-30' } });
    expect(overviewPeriod('this-year', today)).toMatchObject({ from: '2026-01-01', before: { from: '2025-01-01', to: '2025-12-31', label: 'last year' } });
  });
});

describe('type figures', () => {
  const issues = [
    issue('1', 'maternal', '2026-12-02'),
    issue('2', 'maternal', '2026-12-10'),
    issue('3', 'maternal', '2026-11-05'),
    issue('4', 'perinatal', '2026-11-20'),
    issue('5', 'near-miss', '2026-07-01'),
  ];

  it('counts the period, says how it compares, and gives six months', () => {
    const [maternal, perinatal, nearMiss] = typeFigures(issues, overviewPeriod('this-month', today), today);
    expect(maternal).toMatchObject({ count: 2, change: { direction: 'up', text: '▲ 1 more than last month' }, months: [0, 0, 0, 0, 1, 2] });
    expect(perinatal.change.text).toBe('▼ 1 fewer than last month');
    expect(nearMiss).toMatchObject({ count: 0, change: { direction: 'same' }, months: [1, 0, 0, 0, 0, 0] });
  });

  it('gives the months and a series for each type', () => {
    const monthly = monthlySeries(issues, today);
    expect(monthly.months[0]).toBe('Jul');
    expect(monthly.series.map((series) => series.name)).toEqual(['Maternal', 'Perinatal', 'Near miss']);
    expect(monthly.series[0].values).toEqual([0, 0, 0, 0, 1, 2]);
  });
});

describe('needs action', () => {
  it('counts each tile', () => {
    const counts = actionCounts(
      [rec('Overdue', '2026-12-01'), rec('Pending approval', '2026-12-30'), rec('Open', '2026-12-18'), rec('Open', '2027-01-30'), rec('Closed', '2026-12-15')],
      [],
      today,
    );
    expect(counts.map((tile) => [tile.key, tile.count])).toEqual([
      ['overdue', 1],
      ['pending-approval', 1],
      ['pending-acceptance', 0],
      ['due-soon', 1],
    ]);
  });
});

describe('chart helpers', () => {
  it('uses whole-number steps from 0 to at least 4', () => {
    expect(axisFor(0)).toEqual({ top: 4, ticks: [0, 1, 2, 3, 4] });
    expect(axisFor(5)).toEqual({ top: 5, ticks: [0, 1, 2, 3, 4, 5] });
    expect(axisFor(17).ticks).toEqual([0, 4, 8, 12, 16, 20]);
  });

  it('rounds percentages so they add up to 100', () => {
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(percentages([2, 1, 1, 2, 2])).toEqual([25, 13, 12, 25, 25]);
    expect(percentages([0, 0])).toEqual([0, 0]);
  });

  it('keeps pie labels apart on each side', () => {
    const slices = [5, 1, 1, 1, 1, 30].map((value, index) => ({ label: `S${index}`, value, colour: '#000' }));
    const labels = pieLayout(slices, 125, 80, 250);
    for (const side of ['left', 'right']) {
      const ys = labels.filter((label) => label.side === side).map((label) => label.labelY).sort((a, b) => a - b);
      ys.slice(1).forEach((y, index) => expect(y - ys[index]).toBeGreaterThanOrEqual(18));
      ys.forEach((y) => expect(y).toBeLessThanOrEqual(242));
    }
  });
});
