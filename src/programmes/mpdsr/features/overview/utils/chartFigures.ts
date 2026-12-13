import type { StoredIssue, StoredRecommendation } from '../../issues/services/issueService';
import type { RecommendationStatus } from '../../issues/types/issue.types';
import type { FacilityRow, Period, TrackedType } from './trackerFigures';
import { trackedTypes } from './trackerFigures';

// Figures for the overview charts. Every chart counts by the date each issue was logged.

export interface ChartPoint {
  group: string;
  key?: string;
  value: number;
}

// The short names used in the chart keys, and their colours (the same as the summary cards).
export const typeNames: Record<TrackedType, string> = {
  maternal: 'Maternal',
  perinatal: 'Perinatal',
  'near-miss': 'Near miss',
};

export const typeColours: Record<string, string> = {
  Maternal: '#c0392b',
  Perinatal: '#6929c4',
  'Near miss': '#b35900',
};

export const statusColours: Partial<Record<RecommendationStatus, string>> = {
  'Pending review': '#8d8d8d',
  Open: '#1d4ed8',
  'In progress': '#4589ff',
  'Pending acceptance': '#a56eff',
  'Pending approval': '#8a3ffc',
  Overdue: '#da1e28',
  Closed: '#24a148',
};

const statusOrder = Object.keys(statusColours) as RecommendationStatus[];

// How the issues in a period split by type.
export function typeSplit(issues: StoredIssue[], period: Period): ChartPoint[] {
  return trackedTypes.map(({ type }) => ({
    group: typeNames[type],
    value: issues.filter(
      (issue) => issue.issueType === type && issue.dateLogged >= period.from && issue.dateLogged <= period.to
    ).length,
  }));
}

// How many recommendations are at each status. Statuses with none are left out.
export function statusSplit(recommendations: StoredRecommendation[]): ChartPoint[] {
  return statusOrder
    .map((status) => ({
      group: status,
      value: recommendations.filter((recommendation) => recommendation.status === status).length,
    }))
    .filter((point) => point.value > 0);
}

// The last few months up to the one "today" is in, oldest first: "2026-07" and "Jul".
export function lastMonths(today: string, count: number): { key: string; label: string }[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - (count - 1 - index), 1));
    return {
      key: date.toISOString().slice(0, 7),
      label: date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }),
    };
  });
}

// Issues per month for each type, for a stacked bar chart.
export function monthlyCounts(issues: StoredIssue[], today: string, count = 6): ChartPoint[] {
  return lastMonths(today, count).flatMap((month) =>
    trackedTypes.map(({ type }) => ({
      group: typeNames[type],
      key: month.label,
      value: issues.filter((issue) => issue.issueType === type && issue.dateLogged.startsWith(month.key)).length,
    }))
  );
}

// The places with the most issues, split by type, for a horizontal stacked bar chart.
export function topPlaces(rows: FacilityRow[], count = 5): ChartPoint[] {
  return rows.slice(0, count).flatMap((row) => [
    { group: typeNames.maternal, key: row.facility, value: row.maternal },
    { group: typeNames.perinatal, key: row.facility, value: row.perinatal },
    { group: typeNames['near-miss'], key: row.facility, value: row.nearMiss },
  ]);
}

// This week's count against last week's: "▲ 2", "▼ 1" or "No change".
export function weekChange(thisWeek: number, lastWeek: number): { direction: 'up' | 'down' | 'same'; text: string } {
  const difference = thisWeek - lastWeek;
  if (difference > 0) return { direction: 'up', text: `▲ ${difference} vs last week` };
  if (difference < 0) return { direction: 'down', text: `▼ ${-difference} vs last week` };
  return { direction: 'same', text: 'Same as last week' };
}
