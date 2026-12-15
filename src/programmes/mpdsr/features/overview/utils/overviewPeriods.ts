import type { StoredIssue, StoredRecommendation } from '../../issues/services/issueService';
import type { RecommendationEvent } from '../../recommendations/services/recommendationService';
import { addDays } from '../../../utils/dates';
import { lastMonths, typeNames } from './chartFigures';
import { needsAction, type ActionKey } from './overviewFigures';
import { trackedTypes, type TrackedType } from './trackerFigures';

// The one period the whole overview counts in, and the period before it to compare with.
export type OverviewPeriodKey = 'this-week' | 'this-month' | 'last-3-months' | 'this-year';

export interface OverviewPeriod {
  key: OverviewPeriodKey;
  label: string;
  from: string;
  to: string;
  // The whole period before, and how to name it: "last month".
  before: { from: string; to: string; label: string };
}

export const overviewPeriodChoices: { key: OverviewPeriodKey; label: string }[] = [
  { key: 'this-week', label: 'This week' },
  { key: 'this-month', label: 'This month' },
  { key: 'last-3-months', label: 'Last 3 months' },
  { key: 'this-year', label: 'This year' },
];

function monthStart(isoDate: string, monthsBack = 0) {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7)) - 1 - monthsBack;
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
}

export function overviewPeriod(key: OverviewPeriodKey, today: string): OverviewPeriod {
  const label = overviewPeriodChoices.find((choice) => choice.key === key)?.label ?? '';
  if (key === 'this-week') {
    const [year, month, day] = today.split('-').map(Number);
    const monday = addDays(today, -((new Date(year, month - 1, day).getDay() + 6) % 7));
    return { key, label, from: monday, to: today, before: { from: addDays(monday, -7), to: addDays(monday, -1), label: 'last week' } };
  }
  if (key === 'this-month') {
    const from = monthStart(today);
    return { key, label, from, to: today, before: { from: monthStart(today, 1), to: addDays(from, -1), label: 'last month' } };
  }
  if (key === 'last-3-months') {
    const from = monthStart(today, 2);
    return { key, label, from, to: today, before: { from: monthStart(today, 5), to: addDays(from, -1), label: 'the 3 months before' } };
  }
  const year = Number(today.slice(0, 4));
  return { key, label, from: `${year}-01-01`, to: today, before: { from: `${year - 1}-01-01`, to: `${year - 1}-12-31`, label: 'last year' } };
}

const loggedIn = (issue: StoredIssue, from: string, to: string) => issue.dateLogged >= from && issue.dateLogged <= to;

export interface TypeFigure {
  type: TrackedType;
  label: string;
  count: number;
  change: { direction: 'up' | 'down' | 'same'; text: string };
  // Issues of this type in each of the last 6 months, oldest first.
  months: number[];
}

// Each type of issue: how many in the period, against the period before, and the last 6 months.
export function typeFigures(issues: StoredIssue[], period: OverviewPeriod, today: string): TypeFigure[] {
  const months = lastMonths(today, 6);
  return trackedTypes.map(({ type, label }) => {
    const ofType = issues.filter((issue) => issue.issueType === type);
    const count = ofType.filter((issue) => loggedIn(issue, period.from, period.to)).length;
    const before = ofType.filter((issue) => loggedIn(issue, period.before.from, period.before.to)).length;
    const difference = count - before;
    const change =
      difference > 0
        ? { direction: 'up' as const, text: `▲ ${difference} more than ${period.before.label}` }
        : difference < 0
          ? { direction: 'down' as const, text: `▼ ${-difference} fewer than ${period.before.label}` }
          : { direction: 'same' as const, text: `Same as ${period.before.label}` };
    return {
      type,
      label,
      count,
      change,
      months: months.map((month) => ofType.filter((issue) => issue.dateLogged.startsWith(month.key)).length),
    };
  });
}

export interface MonthSeries {
  months: string[];
  series: { name: string; values: number[] }[];
}

// Issues per month for each type, for the bars or lines.
export function monthlySeries(issues: StoredIssue[], today: string, count = 6): MonthSeries {
  const months = lastMonths(today, count);
  return {
    months: months.map((month) => month.label),
    series: trackedTypes.map(({ type }) => ({
      name: typeNames[type],
      values: months.map((month) => issues.filter((issue) => issue.issueType === type && issue.dateLogged.startsWith(month.key)).length),
    })),
  };
}

// The four "needs action" tiles, in the order shown.
export const actionTiles: { key: ActionKey; label: string }[] = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'pending-approval', label: 'Waiting for approval' },
  { key: 'pending-acceptance', label: 'Not yet accepted' },
  { key: 'due-soon', label: 'Due in the next 7 days' },
];

export function actionCounts(recommendations: StoredRecommendation[], events: RecommendationEvent[], today: string) {
  return actionTiles.map((tile) => ({
    ...tile,
    count: recommendations.filter((recommendation) => needsAction(tile.key, recommendation, events, today)).length,
  }));
}

// Whole-number steps for a value axis: 0–4 at least, and at most six lines.
export function axisFor(max: number) {
  const step = max <= 5 ? 1 : Math.ceil(max / 5);
  const top = Math.max(step * Math.ceil(max / step), step === 1 ? 4 : step * 3);
  const ticks: number[] = [];
  for (let value = 0; value <= top; value += step) ticks.push(value);
  return { top, ticks };
}

export interface PieSlice {
  label: string;
  value: number;
  colour: string;
}

export interface PieLabel extends PieSlice {
  percent: number;
  // Where the slice is drawn, from and to, in radians from 12 o'clock.
  start: number;
  end: number;
  side: 'left' | 'right';
  // Where its label sits, moved apart so no two labels overlap.
  labelY: number;
}

// Whole percentages that add up to 100 (largest remainders get the leftover points).
export function percentages(values: number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total === 0) return values.map(() => 0);
  const exact = values.map((value) => (value * 100) / total);
  const whole = exact.map(Math.floor);
  let left = 100 - whole.reduce((sum, value) => sum + value, 0);
  const order = exact.map((value, index) => ({ index, rest: value - Math.floor(value) })).sort((a, b) => b.rest - a.rest);
  for (const { index } of order) {
    if (left <= 0) break;
    whole[index] += 1;
    left -= 1;
  }
  return whole;
}

// The slices of a pie with their labels, each label pushed down (then up) until it clears its neighbour.
export function pieLayout(slices: PieSlice[], cy: number, radius: number, height: number, gap = 18): PieLabel[] {
  const shown = slices.filter((slice) => slice.value > 0);
  const total = shown.reduce((sum, slice) => sum + slice.value, 0);
  const percents = percentages(shown.map((slice) => slice.value));
  let angle = 0;
  const labels = shown.map((slice, index) => {
    const start = angle;
    const end = angle + (2 * Math.PI * slice.value) / total;
    angle = end;
    const middle = (start + end) / 2;
    const y = cy - (radius + 14) * Math.cos(middle);
    return { ...slice, percent: percents[index], start, end, side: Math.sin(middle) >= 0 ? 'right' : 'left', labelY: y } as PieLabel;
  });
  for (const side of ['left', 'right'] as const) {
    const column = labels.filter((label) => label.side === side).sort((a, b) => a.labelY - b.labelY);
    for (let index = 1; index < column.length; index += 1) {
      column[index].labelY = Math.max(column[index].labelY, column[index - 1].labelY + gap);
    }
    const overflow = column.length ? column[column.length - 1].labelY - (height - 8) : 0;
    if (overflow > 0) {
      for (let index = column.length - 1; index >= 0; index -= 1) {
        column[index].labelY -= overflow;
        if (index > 0) column[index - 1].labelY = Math.min(column[index - 1].labelY, column[index].labelY - gap);
      }
    }
  }
  return labels;
}
