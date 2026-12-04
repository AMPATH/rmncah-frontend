import { useState } from 'react';
import { Button, MenuButton, MenuItem } from '@carbon/react';
import { Printer } from '@carbon/icons-react';
import DashboardFilters from '../components/DashboardFilters';
import StatPanel from '../components/StatPanel';
import TrendTable from '../components/TrendTable';
import type { DashboardFilterValues } from '../types/dashboard.types';
import { downloadReport, getReports, reportQuery } from '../services/reportsService';
import type { Reports } from '../services/reportsService';
import { reportPanels, trendRows } from '../utils/reportPanels';
import { showToast } from '../../../components/shared/toast/toast';
import { getToday } from '../../../utils/dates';
import { useApiData } from '../../../hooks/useApiData';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import { useCurrentUser } from '../../../context/currentUserContext';
import { can } from '../../../auth/permissions';
import './DashboardPage.scss';
import { reasonOf } from '../../../utils/problems';

const noFilters: DashboardFilterValues = {
  county: '',
  subCounty: '',
  facility: '',
  caseType: '',
  status: '',
  period: '',
};

// Panel titles shown while the figures load.
const loadingTitles = ['Cases by type', 'Cases by status', 'Top contributing factors'];

function DashboardPage() {
  const [filters, setFilters] = useState<DashboardFilterValues>(noFilters);
  const [busy, setBusy] = useState(false);

  const { currentUser, locations, scope } = useCurrentUser();
  const placesOfType = (type: string) =>
    locations
      .filter((location) => location.type === type && scope.has(location.name))
      .map((location) => ({ id: location.id, name: location.name }));

  const today = getToday();
  const query = reportQuery(filters, today);
  const queryKey = JSON.stringify(query);
  // Each answer is kept with the filters it was for, so old figures never show under new filters.
  const reportsData = useApiData<{ key: string; reports: Reports } | null>(
    async () => ({ key: queryKey, reports: await getReports(query) }),
    null,
    [queryKey],
  );
  const current = reportsData.data?.key === queryKey ? reportsData.data.reports : null;
  const loading = current === null && !reportsData.failed;
  const reports = current;

  const panels = reports ? reportPanels(reports) : [];
  const months = reports ? trendRows(reports.trends.months) : [];
  const canExport = can(currentUser, 'reports.export');

  function handleFilterChange(name: keyof DashboardFilterValues, value: string) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  async function handleDownload(format: 'xlsx' | 'pdf') {
    setBusy(true);
    try {
      await downloadReport(format, query, `mpdsr-report-${today}.${format}`);
    } catch (error) {
      showToast(`Couldn't make the ${format === 'xlsx' ? 'Excel file' : 'PDF'}. ${reasonOf(error)}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Reports</h1>
        <div className="form-actions no-print">
          {canExport && (
            <MenuButton kind="tertiary" label={busy ? 'Preparing…' : 'Download'} disabled={busy} menuAlignment="bottom-end">
              <MenuItem label="Excel (.xlsx)" onClick={() => handleDownload('xlsx')} />
              <MenuItem label="PDF" onClick={() => handleDownload('pdf')} />
            </MenuButton>
          )}
          <Button kind="ghost" renderIcon={Printer} onClick={() => window.print()}>
            Print
          </Button>
        </div>
      </div>

      {reportsData.failed && <ApiErrorNotice error={reportsData.error} onRetry={reportsData.reload} />}

      <div className="no-print">
        <DashboardFilters
          filters={filters}
          counties={placesOfType('county')}
          subCounties={placesOfType('sub-county')}
          facilities={placesOfType('facility')}
          onFilterChange={handleFilterChange}
        />
      </div>

      <div className="dashboard-grid">
        {loading
          ? loadingTitles.map((title) => <StatPanel key={title} title={title} rows={[]} loading />)
          : panels.map((panel) => <StatPanel key={panel.title} title={panel.title} rows={panel.rows} note={panel.note} />)}
      </div>

      {!loading && reports && (
        <div className="dashboard-places">
          <TrendTable rows={months} />
        </div>
      )}

      <p className="form-note">
        Figures come from the server and are limited to your access level.
      </p>
    </div>
  );
}

export default DashboardPage;
