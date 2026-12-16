import type { Reports, TrendPeriod } from '../services/reportsService';
import type { StatRow } from '../types/dashboard.types';

// Turns the backend's report figures into the panels the Reports page, its print view and its
// downloads show.

export interface Panel {
  title: string;
  rows: StatRow[];
  note?: string;
}

export const caseTypeLabels: Record<string, string> = {
  MATERNAL: 'Maternal',
  PERINATAL: 'Perinatal',
  NEAR_MISS: 'Near miss',
};

export const caseStatusLabels: Record<string, string> = {
  DRAFT: 'Draft',
  NOTIFIED: 'Waiting for review',
  UNDER_REVIEW: 'Under review',
  REVIEW_COMPLETED: 'Review completed',
  RESPONSE_IN_PROGRESS: 'Response in progress',
  REOPENED: 'Reopened',
  CLOSED: 'Closed',
  VOIDED: 'Voided',
};

export const assignmentStatusLabels: Record<string, string> = {
  PENDING_ACCEPTANCE: 'Pending acceptance',
  ACTIVE: 'In progress',
  ESCALATED: 'Escalated',
  DECLINED: 'Declined',
  COMPLETED: 'Completed',
  SUPERSEDED: 'Replaced by a reassignment',
  CANCELLED: 'Cancelled',
};

export const completionStatusLabels: Record<string, string> = {
  NO_SUBMISSION: 'Not yet closed out',
  PENDING: 'Waiting for approval',
  VERIFIED: 'Approved',
  RETURNED: 'Sent back',
};

export const classificationLabels: Record<string, string> = {
  IMMEDIATE: 'Immediate (1 month)',
  INTERMEDIATE: 'Intermediate (3 months)',
  LONG_TERM: 'Long term (6 months)',
};

export const levelLabels: Record<string, string> = {
  COMMUNITY: 'Community',
  FACILITY: 'Facility',
  SUB_COUNTY: 'Sub-county',
  COUNTY: 'County',
};

export const delayLabels: Record<string, string> = {
  FIRST: '1st delay',
  SECOND: '2nd delay',
  THIRD: '3rd delay',
};

export const escalationTypeLabels: Record<string, string> = {
  UNACCEPTED: 'Not accepted in time',
  DECLINED: 'Declined',
  OVERDUE: 'Overdue',
};

export const escalationStatusLabels: Record<string, string> = {
  OPEN: 'Open',
  RESOLVED: 'Resolved',
  CANCELLED: 'Cancelled',
};

function labelled<K extends string>(
  rows: ({ count: number } & Record<K, string>)[],
  key: K,
  labels: Record<string, string>,
): StatRow[] {
  return rows.map((row) => ({ label: labels[row[key]] ?? row[key], value: row.count }));
}

// "12.5 hours", or days once it is two days or more.
export function duration(hours: number | null): string {
  if (hours === null) return '—';
  if (hours < 48) return `${hours.toFixed(1)} hours`;
  return `${(hours / 24).toFixed(1)} days`;
}

// "3 of 4 (75%)"; the backend gives the rate already worked out.
export function share(part: number, whole: number, rate: number | null): string {
  if (whole === 0 || rate === null) return '—';
  return `${part} of ${whole} (${Math.round(rate)}%)`;
}

function topCauses(rows: Reports['causes']['maternal']): StatRow[] {
  if (rows.length === 0) return [{ label: 'None recorded', value: 0 }];
  return rows.slice(0, 6).map((row) => ({ label: `${row.code} · ${row.description}`, value: row.count }));
}

export function reportPanels(reports: Reports): Panel[] {
  const { overview, causes, factors, recommendations, escalations, performance } = reports;
  const review = performance.reviewPerformance;
  const work = performance.recommendationPerformance;
  const topFactors = [...factors.factors].sort(
    (a, b) => b.caseCount - a.caseCount || a.factorName.localeCompare(b.factorName),
  );

  return [
    {
      title: 'Cases by type',
      rows: [
        { label: 'Maternal deaths', value: overview.maternalDeaths },
        { label: 'Perinatal deaths', value: overview.perinatalDeaths },
        { label: 'Near misses', value: overview.nearMisses },
        { label: 'All cases', value: overview.totalCases },
      ],
    },
    {
      title: 'Cases by status',
      rows: labelled(overview.byStatus.filter((row) => row.status !== 'DRAFT'), 'status', caseStatusLabels),
    },
    {
      title: 'Top contributing factors',
      rows: topFactors.length
        ? topFactors.slice(0, 6).map((row) => ({
            label: `${delayLabels[row.delayLevel] ?? row.delayLevel} · ${row.factorName}`,
            value: row.caseCount,
          }))
        : [{ label: 'None recorded', value: 0 }],
      note: 'Number of cases with each factor.',
    },
    { title: 'Maternal causes of death', rows: topCauses(causes.maternal), note: 'Final cause, set at the review.' },
    { title: 'Perinatal causes of death', rows: topCauses(causes.perinatal), note: 'Final cause, set at the review.' },
    {
      title: 'Recommendations by status',
      rows: labelled(recommendations.summary.byAssignmentStatus, 'status', assignmentStatusLabels),
    },
    {
      title: 'Close-out',
      rows: labelled(recommendations.summary.byCompletionStatus, 'completionStatus', completionStatusLabels),
    },
    {
      title: 'By classification',
      rows: labelled(recommendations.summary.byClassification, 'classification', classificationLabels),
    },
    {
      title: 'By level of implementation',
      rows: labelled(recommendations.summary.byTargetLevel, 'targetLevel', levelLabels),
    },
    {
      title: 'Escalations by reason',
      rows: labelled(escalations.summary.byType, 'type', escalationTypeLabels),
    },
    {
      title: 'Escalations by status',
      rows: labelled(escalations.summary.byStatus, 'status', escalationStatusLabels),
    },
    {
      title: 'Case reviews',
      rows: [
        { label: 'Reviews completed', value: review.completedReviews },
        { label: 'Waiting for review', value: review.pendingReviews },
        { label: 'Average time to review', value: duration(review.averageTurnaroundHours) },
        { label: 'Reviewed on time', value: share(review.onTimeReviews, review.completedReviews, review.timelinessRate) },
        { label: 'Reviewed late', value: review.lateReviews },
      ],
    },
    {
      title: 'Recommendation performance',
      rows: [
        { label: 'Accepted', value: share(work.acceptedAssignments, work.totalAssignments, work.acceptanceRate) },
        { label: 'Average time to acceptance', value: duration(work.averageAcceptanceHours) },
        { label: 'Approved as done', value: share(work.verifiedAssignments, work.totalAssignments, work.verificationRate) },
        { label: 'Average time to approval', value: duration(work.averageVerifiedCompletionHours) },
        { label: 'Overdue', value: work.overdueAssignments },
      ],
    },
  ];
}

export interface TrendRow {
  id: string;
  month: string;
  total: number;
  maternal: number;
  perinatal: number;
  nearMiss: number;
}

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-11" → "Nov 2026".
export function monthLabel(period: string): string {
  const [year, month] = period.split('-');
  const name = monthNames[Number(month) - 1];
  return name ? `${name} ${year}` : period;
}

// The last 12 months, newest first.
export function trendRows(months: TrendPeriod[]): TrendRow[] {
  const countOf = (period: TrendPeriod, caseType: string) =>
    period.byType.find((row) => row.caseType === caseType)?.count ?? 0;
  return [...months]
    .sort((a, b) => b.period.localeCompare(a.period))
    .slice(0, 12)
    .map((period) => ({
      id: period.period,
      month: monthLabel(period.period),
      total: period.totalCases,
      maternal: countOf(period, 'MATERNAL'),
      perinatal: countOf(period, 'PERINATAL'),
      nearMiss: countOf(period, 'NEAR_MISS'),
    }));
}
