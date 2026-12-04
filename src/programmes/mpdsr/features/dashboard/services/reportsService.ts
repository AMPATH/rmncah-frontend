import { server } from '../../../api/backendApi';
import { downloadBackendFile } from '../../../api/apiClient';
import { addDays } from '../../../utils/dates';
import type { DashboardFilterValues } from '../types/dashboard.types';

// The backend works out every report figure for the person's place. These are its replies,
// trimmed to the parts the Reports page shows.

export interface OverviewReport {
  totalCases: number;
  maternalDeaths: number;
  perinatalDeaths: number;
  nearMisses: number;
  byStatus: { status: string; count: number }[];
}

export interface CauseRow {
  causeId: string;
  code: string;
  description: string;
  count: number;
}

export interface CausesReport {
  maternal: CauseRow[];
  perinatal: CauseRow[];
}

export interface FactorRow {
  factorId: string;
  factorName: string;
  delayLevel: string;
  caseCount: number;
}

export interface FactorsReport {
  totalCases: number;
  factors: FactorRow[];
}

export interface RecommendationsReport {
  total: number;
  summary: {
    byAssignmentStatus: { status: string; count: number }[];
    byTargetLevel: { targetLevel: string; count: number }[];
    byClassification: { classification: string; count: number }[];
    byCompletionStatus: { completionStatus: string; count: number }[];
  };
}

export interface EscalationsReport {
  total: number;
  summary: {
    byType: { type: string; count: number }[];
    byStatus: { status: string; count: number }[];
  };
}

export interface PerformanceReport {
  reviewPerformance: {
    totalCases: number;
    completedReviews: number;
    pendingReviews: number;
    averageTurnaroundHours: number | null;
    onTimeReviews: number;
    lateReviews: number;
    timelinessRate: number | null;
  };
  recommendationPerformance: {
    totalAssignments: number;
    acceptedAssignments: number;
    acceptanceRate: number | null;
    averageAcceptanceHours: number | null;
    verifiedAssignments: number;
    verificationRate: number | null;
    averageVerifiedCompletionHours: number | null;
    overdueAssignments: number;
  };
}

export interface TrendPeriod {
  period: string;
  totalCases: number;
  byType: { caseType: string; count: number }[];
}

export interface TrendsReport {
  months: TrendPeriod[];
}

export interface Reports {
  overview: OverviewReport;
  causes: CausesReport;
  factors: FactorsReport;
  recommendations: RecommendationsReport;
  escalations: EscalationsReport;
  performance: PerformanceReport;
  trends: TrendsReport;
}

export type ReportQuery = Record<string, string | number | undefined>;

function periodStart(period: string, today: string): string | undefined {
  const [year, month] = today.split('-');
  if (period === 'this-month') return `${year}-${month}-01`;
  if (period === 'this-year') return `${year}-01-01`;
  if (period === 'last-3-months') return addDays(today, -91);
  if (period === 'last-6-months') return addDays(today, -182);
  return undefined;
}

// The filters as the backend reads them. Places are sent by ID; the period becomes a date range
// on the date each case was notified.
export function reportQuery(filters: DashboardFilterValues, today: string): ReportQuery {
  const fromDate = periodStart(filters.period, today);
  return {
    countyId: filters.county || undefined,
    subCountyId: filters.subCounty || undefined,
    facilityId: filters.facility || undefined,
    caseType: filters.caseType || undefined,
    status: filters.status || undefined,
    fromDate,
    toDate: fromDate ? today : undefined,
  };
}

// Every report the page shows. The lists behind the summaries are paged, so ask for one row only.
export async function getReports(query: ReportQuery): Promise<Reports> {
  const summaryOnly = { ...query, page: 1, limit: 1 };
  const [overview, causes, factors, recommendations, escalations, performance, trends] = await Promise.all([
    server.get<OverviewReport>('/reports/overview', query),
    server.get<CausesReport>('/reports/causes-of-death', query),
    server.get<FactorsReport>('/reports/contributing-factors', query),
    server.get<RecommendationsReport>('/reports/recommendations', summaryOnly),
    server.get<EscalationsReport>('/reports/escalations', summaryOnly),
    server.get<PerformanceReport>('/reports/performance', summaryOnly),
    server.get<TrendsReport>('/reports/trends', query),
  ]);
  return { overview, causes, factors, recommendations, escalations, performance, trends };
}

// The backend builds the Excel and PDF files from the same filters.
export async function downloadReport(format: 'xlsx' | 'pdf', query: ReportQuery, fileName: string): Promise<void> {
  const file = await downloadBackendFile(`/reports/export/${format}`, query);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}
