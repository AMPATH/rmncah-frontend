import { describe, expect, it } from 'vitest';
import type { StoredIssue, StoredRecommendation } from '../../issues/services/issueService';
import { lastMonths, monthlyCounts, statusSplit, topPlaces, typeSplit, weekChange } from './chartFigures';
import type { FacilityRow } from './trackerFigures';

const issue = (issueType: string, dateLogged: string) => ({ issueType, dateLogged }) as StoredIssue;
const recommendation = (status: string) => ({ status }) as StoredRecommendation;

describe('chart figures', () => {
  it('splits a period by type', () => {
    const issues = [issue('maternal', '2026-12-02'), issue('perinatal', '2026-12-03'), issue('perinatal', '2026-11-30')];
    expect(typeSplit(issues, { key: 'this-month', label: '', detail: '', from: '2026-12-01', to: '2026-12-10' })).toEqual([
      { group: 'Maternal', value: 1 },
      { group: 'Perinatal', value: 1 },
      { group: 'Near miss', value: 0 },
    ]);
  });

  it('counts statuses in order and leaves out the empty ones', () => {
    const split = statusSplit([recommendation('Closed'), recommendation('Open'), recommendation('Closed')]);
    expect(split).toEqual([
      { group: 'Open', value: 1 },
      { group: 'Closed', value: 2 },
    ]);
  });

  it('lists the last months across a new year', () => {
    expect(lastMonths('2027-02-15', 4).map((month) => month.label)).toEqual(['Nov', 'Dec', 'Jan', 'Feb']);
  });

  it('counts issues per month and type', () => {
    const counts = monthlyCounts([issue('near-miss', '2026-11-05'), issue('near-miss', '2026-11-20')], '2026-12-10', 2);
    expect(counts.find((point) => point.key === 'Nov' && point.group === 'Near miss')?.value).toBe(2);
    expect(counts).toHaveLength(6);
  });

  it('keeps the top places only', () => {
    const rows = Array.from({ length: 7 }, (_, index) => ({ facility: `Place ${index}`, maternal: 1, perinatal: 0, nearMiss: 0 }) as FacilityRow);
    expect(new Set(topPlaces(rows).map((point) => point.key)).size).toBe(5);
  });

  it('describes the change from last week', () => {
    expect(weekChange(3, 1).text).toBe('▲ 2 vs last week');
    expect(weekChange(1, 2).direction).toBe('down');
    expect(weekChange(2, 2).text).toBe('Same as last week');
  });
});
