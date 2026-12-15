import type { Reports } from '../services/reportsService';
import type { MonthSeries, PieSlice } from '../../overview/utils/overviewPeriods';
import {
  assignmentStatusLabels,
  caseStatusLabels,
  classificationLabels,
  completionStatusLabels,
  delayLabels,
  duration,
  escalationStatusLabels,
  escalationTypeLabels,
  levelLabels,
  monthLabel,
} from './reportPanels';

// The Reports page as charts: the same figures the panels used, with a colour for each part.
// The page draws them, and the PDF and Excel downloads draw them again as pictures.

export interface BarRow {
  label: string;
  value: number;
  colour: string;
  // What the colour stands for, e.g. "1st delay".
  group?: string;
}

export interface Ring {
  label: string;
  percent: number | null;
  detail: string;
  note: string;
  colour: string;
  alert?: boolean;
}

export interface ReportCharts {
  totals: { all: number; maternal: number; perinatal: number; nearMiss: number };
  rings: Ring[];
  monthly: MonthSeries;
  caseStatus: PieSlice[];
  factors: BarRow[];
  maternalCauses: BarRow[];
  perinatalCauses: BarRow[];
  recommendationStatus: PieSlice[];
  closeOut: PieSlice[];
  classification: BarRow[];
  level: BarRow[];
  escalationReason: BarRow[];
  escalationStatus: BarRow[];
  totalRecommendations: number;
  totalEscalations: number;
}

export const typeColours: Record<string, string> = { Maternal: '#c0392b', Perinatal: '#6929c4', 'Near miss': '#b35900' };

export const delayColours: Record<string, string> = { FIRST: '#0f62fe', SECOND: '#1192e8', THIRD: '#009d9a' };

const caseStatusColours: Record<string, string> = {
  NOTIFIED: '#8d8d8d',
  UNDER_REVIEW: '#a56eff',
  REVIEW_COMPLETED: '#1192e8',
  RESPONSE_IN_PROGRESS: '#0f62fe',
  REOPENED: '#f1c21b',
  CLOSED: '#24a148',
  VOIDED: '#c6c6c6',
};

const assignmentColours: Record<string, string> = {
  PENDING_ACCEPTANCE: '#a56eff',
  ACTIVE: '#0f62fe',
  ESCALATED: '#da1e28',
  DECLINED: '#ff832b',
  COMPLETED: '#24a148',
  SUPERSEDED: '#c6c6c6',
  CANCELLED: '#8d8d8d',
};

const completionColours: Record<string, string> = {
  NO_SUBMISSION: '#c6c6c6',
  PENDING: '#f1c21b',
  VERIFIED: '#24a148',
  RETURNED: '#da1e28',
};

const escalationStatusColours: Record<string, string> = { OPEN: '#f1c21b', RESOLVED: '#24a148', CANCELLED: '#8d8d8d' };

const ACCENT = '#1d4ed8';

function slices<K extends string>(
  rows: ({ count: number } & Record<K, string>)[],
  key: K,
  labels: Record<string, string>,
  colours: Record<string, string>,
): PieSlice[] {
  return rows
    .filter((row) => row.count > 0)
    .map((row) => ({ label: labels[row[key]] ?? row[key], value: row.count, colour: colours[row[key]] ?? '#8d8d8d' }));
}

function bars<K extends string>(
  rows: ({ count: number } & Record<K, string>)[],
  key: K,
  labels: Record<string, string>,
  colourOf: (raw: string) => string,
): BarRow[] {
  return rows.map((row) => ({ label: labels[row[key]] ?? row[key], value: row.count, colour: colourOf(row[key]) }));
}

// "29 of 36"; the backend gives the rate already worked out.
function ofWhole(part: number, whole: number) {
  return whole === 0 ? 'None yet' : `${part} of ${whole}`;
}

export function reportCharts(reports: Reports): ReportCharts {
  const { overview, causes, factors, recommendations, escalations, performance, trends } = reports;
  const review = performance.reviewPerformance;
  const work = performance.recommendationPerformance;

  // The last 12 months, oldest first.
  const months = [...trends.months].sort((a, b) => a.period.localeCompare(b.period)).slice(-12);
  const countOf = (period: (typeof months)[number], caseType: string) =>
    period.byType.find((row) => row.caseType === caseType)?.count ?? 0;

  return {
    totals: {
      all: overview.totalCases,
      maternal: overview.maternalDeaths,
      perinatal: overview.perinatalDeaths,
      nearMiss: overview.nearMisses,
    },
    rings: [
      {
        label: 'Reviewed on time',
        percent: review.completedReviews === 0 ? null : review.timelinessRate,
        detail: ofWhole(review.onTimeReviews, review.completedReviews),
        note: `Average ${duration(review.averageTurnaroundHours)}`,
        colour: '#24a148',
      },
      {
        label: 'Recommendations accepted',
        percent: work.totalAssignments === 0 ? null : work.acceptanceRate,
        detail: ofWhole(work.acceptedAssignments, work.totalAssignments),
        note: `Average ${duration(work.averageAcceptanceHours)}`,
        colour: '#0f62fe',
      },
      {
        label: 'Approved as done',
        percent: work.totalAssignments === 0 ? null : work.verificationRate,
        detail: ofWhole(work.verifiedAssignments, work.totalAssignments),
        note: `${work.overdueAssignments} overdue`,
        colour: '#f1c21b',
        alert: work.overdueAssignments > 0,
      },
    ],
    monthly: {
      months: months.map((period) => monthLabel(period.period).split(' ')[0]),
      series: [
        { name: 'Maternal', values: months.map((period) => countOf(period, 'MATERNAL')) },
        { name: 'Perinatal', values: months.map((period) => countOf(period, 'PERINATAL')) },
        { name: 'Near miss', values: months.map((period) => countOf(period, 'NEAR_MISS')) },
      ],
    },
    caseStatus: slices(overview.byStatus.filter((row) => row.status !== 'DRAFT'), 'status', caseStatusLabels, caseStatusColours),
    factors: [...factors.factors]
      .sort((a, b) => b.caseCount - a.caseCount || a.factorName.localeCompare(b.factorName))
      .slice(0, 8)
      .map((row) => ({
        label: row.factorName,
        value: row.caseCount,
        colour: delayColours[row.delayLevel] ?? ACCENT,
        group: delayLabels[row.delayLevel] ?? row.delayLevel,
      })),
    maternalCauses: causes.maternal.slice(0, 8).map((row) => ({ label: `${row.code} · ${row.description}`, value: row.count, colour: typeColours.Maternal })),
    perinatalCauses: causes.perinatal.slice(0, 8).map((row) => ({ label: `${row.code} · ${row.description}`, value: row.count, colour: typeColours.Perinatal })),
    recommendationStatus: slices(recommendations.summary.byAssignmentStatus, 'status', assignmentStatusLabels, assignmentColours),
    closeOut: slices(recommendations.summary.byCompletionStatus, 'completionStatus', completionStatusLabels, completionColours),
    classification: bars(recommendations.summary.byClassification, 'classification', classificationLabels, () => ACCENT),
    level: bars(recommendations.summary.byTargetLevel, 'targetLevel', levelLabels, () => ACCENT),
    escalationReason: bars(escalations.summary.byType, 'type', escalationTypeLabels, () => '#da1e28').sort((a, b) => b.value - a.value),
    escalationStatus: bars(escalations.summary.byStatus, 'status', escalationStatusLabels, (raw) => escalationStatusColours[raw] ?? '#8d8d8d'),
    totalRecommendations: recommendations.total,
    totalEscalations: escalations.total,
  };
}

// The delay levels in the factors chart, for its key.
export const delayKey = Object.entries(delayColours).map(([key, colour]) => ({ label: delayLabels[key] ?? key, colour }));
