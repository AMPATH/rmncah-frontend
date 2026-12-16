import { useState } from 'react';
import { Button, SkeletonPlaceholder } from '@carbon/react';
import { Printer } from '@carbon/icons-react';
import DashboardFilters from '../components/DashboardFilters';
import TrendTable from '../components/TrendTable';
import ReportHeadline from '../components/ReportHeadline';
import BarList from '../components/BarList';
import MonthlyChart from '../../overview/components/MonthlyChart';
import StatusPie from '../../overview/components/StatusPie';
import DownloadMenu from '../../../components/shared/DownloadMenu';
import type { DashboardFilterValues } from '../types/dashboard.types';
import { getReports, reportQuery } from '../services/reportsService';
import type { Reports } from '../services/reportsService';
import { caseStatusLabels, caseTypeLabels, trendRows } from '../utils/reportPanels';
import { delayKey, reportCharts, typeColours } from '../utils/reportCharts';
import { reportFile } from '../utils/reportExport';
import { getToday } from '../../../utils/dates';
import { useApiData } from '../../../hooks/useApiData';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import { useCurrentUser } from '../../../context/currentUserContext';
import '../../overview/components/Overview.scss';
import './DashboardPage.scss';

const noFilters: DashboardFilterValues = {
  county: '',
  subCounty: '',
  facility: '',
  caseType: '',
  status: '',
  period: '',
};

const periodLabels: Record<string, string> = {
  'this-month': 'This month',
  'last-3-months': 'Last 3 months',
  'last-6-months': 'Last 6 months',
  'this-year': 'This year',
};

function DashboardPage() {
  const [filters, setFilters] = useState<DashboardFilterValues>(noFilters);

  const { currentUser, locations, scope } = useCurrentUser();
  // The places in the person's area; each box offers only those under the place chosen above it.
  const nameOf = (id: string) => locations.find((location) => location.id === id)?.name ?? '';
  const parentOf = new Map(locations.map((location) => [location.name, location.parent]));
  const isUnder = (name: string, ancestor: string) => {
    for (let parent = parentOf.get(name); parent; parent = parentOf.get(parent)) {
      if (parent === ancestor) return true;
    }
    return false;
  };
  const placesOfType = (type: string, under = '') =>
    locations
      .filter((location) => location.type === type && scope.has(location.name) && (!under || isUnder(location.name, under)))
      .map((location) => ({ id: location.id, name: location.name }));
  const subCountyOptions = placesOfType('sub-county', nameOf(filters.county));
  const facilityOptions = placesOfType('facility', nameOf(filters.subCounty) || nameOf(filters.county));

  const today = getToday();
  const query = reportQuery(filters, today);
  const queryKey = JSON.stringify(query);
  // Each answer is kept with the filters it was for, so old figures never show under new filters.
  const reportsData = useApiData<{ key: string; reports: Reports } | null>(
    async () => ({ key: queryKey, reports: await getReports(query) }),
    null,
    [queryKey],
  );
  const reports = reportsData.data?.key === queryKey ? reportsData.data.reports : null;
  const loading = reports === null && !reportsData.failed;
  const charts = reports ? reportCharts(reports) : null;
  const filtered = Object.values(filters).some((value) => value !== '');

  // A new county or sub-county clears the choices under it, which may no longer be inside it.
  function handleFilterChange(name: keyof DashboardFilterValues, value: string) {
    setFilters((current) => ({
      ...current,
      [name]: value,
      ...(name === 'county' ? { subCounty: '', facility: '' } : {}),
      ...(name === 'subCounty' ? { facility: '' } : {}),
    }));
  }

  // The filters in words, for the top of the downloaded file.
  function filtersInWords() {
    const parts = [
      nameOf(filters.facility) || nameOf(filters.subCounty) || nameOf(filters.county) || 'All your places',
      filters.caseType ? caseTypeLabels[filters.caseType] : 'All case types',
      filters.status ? caseStatusLabels[filters.status] : '',
      periodLabels[filters.period] ?? 'All time',
    ];
    return parts.filter(Boolean).join(' · ');
  }

  return (
    <div className="page reports-page">
      <div className="page-header">
        <h1>Reports</h1>
        <div className="form-actions no-print">
          {reports && charts && (
            <DownloadMenu
              build={(extension) =>
                reportFile(reports, charts, { today, madeBy: currentUser?.fullName, filters: filtersInWords() }, extension)
              }
            />
          )}
          <Button kind="ghost" renderIcon={Printer} onClick={() => window.print()}>
            Print
          </Button>
        </div>
      </div>

      {reportsData.failed && <ApiErrorNotice error={reportsData.error} onRetry={reportsData.reload} />}

      <div className="report-filters no-print">
        <DashboardFilters
          filters={filters}
          counties={placesOfType('county')}
          subCounties={subCountyOptions}
          facilities={facilityOptions}
          onFilterChange={handleFilterChange}
        />
        <Button kind="ghost" size="sm" className="report-filters__clear" disabled={!filtered} onClick={() => setFilters(noFilters)}>
          Clear filters
        </Button>
      </div>

      {loading && (
        <div className="report-loading" aria-busy="true" aria-label="Loading">
          {Array.from({ length: 6 }, (_, index) => (
            <SkeletonPlaceholder key={index} className="report-loading__card" />
          ))}
        </div>
      )}

      {charts && reports && (
        <>
          <ReportHeadline totals={charts.totals} rings={charts.rings} />

          <h2 className="report-section">Cases</h2>
          <MonthlyChart
            data={charts.monthly}
            colours={typeColours}
            title="Cases by month"
            note="Last 12 months, by date notified"
            storageKey="mpdsr.reports.monthlyView"
            table={<TrendTable rows={trendRows(reports.trends.months)} />}
          />
          <div className="report-pair">
            <StatusPie
              title="Cases by status"
              slices={charts.caseStatus}
              note={`${charts.totals.all} ${charts.totals.all === 1 ? 'case' : 'cases'}`}
              empty="No cases match these filters."
            />
            <BarList title="Top contributing factors" rows={charts.factors} note="Cases with each factor" colourKey={delayKey} />
          </div>

          <h2 className="report-section">Causes of death</h2>
          <div className="report-pair">
            <BarList title="Maternal causes" rows={charts.maternalCauses} note="Final cause, set at the review" />
            <BarList title="Perinatal causes" rows={charts.perinatalCauses} note="Final cause, set at the review" />
          </div>

          <h2 className="report-section">Recommendations</h2>
          <div className="report-pair">
            <StatusPie
              title="By status"
              label="Recommendations by status"
              slices={charts.recommendationStatus}
              note={`${charts.totalRecommendations} recommendations`}
            />
            <StatusPie title="Close-out" label="Recommendation close-out" slices={charts.closeOut} note={`${charts.totalRecommendations} recommendations`} />
            <BarList title="By classification" label="Recommendations by classification" rows={charts.classification} />
            <BarList title="By level of implementation" label="Recommendations by level of implementation" rows={charts.level} />
          </div>

          <h2 className="report-section">Escalations</h2>
          <div className="report-pair">
            <BarList title="By reason" label="Escalations by reason" rows={charts.escalationReason} note={`${charts.totalEscalations} escalations`} />
            <BarList title="By status" label="Escalations by status" rows={charts.escalationStatus} />
          </div>
        </>
      )}

      <p className="form-note">Figures come from the server and are limited to your access level.</p>
    </div>
  );
}

export default DashboardPage;
