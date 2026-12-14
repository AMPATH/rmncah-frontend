import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from '@carbon/icons-react';
import { Link } from 'react-router';
import {
  Button,
  DataTable,
  DataTableSkeleton,
  Search,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  TextInput,
} from '@carbon/react';
import TablePager from '../../../components/shared/TablePager';
import { pageOf, usePager } from '../../../components/shared/tablePagerUtils';
import DownloadMenu from '../../../components/shared/DownloadMenu';
import { useCurrentUser } from '../../../context/currentUserContext';
import { can } from '../../../auth/permissions';
import { issuesInScope } from '../../../auth/scope';
import { placesWithin } from '../../../auth/locations';
import { useApiData } from '../../../hooks/useApiData';
import { getToday } from '../../../utils/dates';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import { getIssues, getStoredRecommendations } from '../services/issueService';
import type { StoredIssue, StoredRecommendation } from '../services/issueService';
import { filterIssues, noIssueFilters, reviewState } from '../utils/issueFilters';
import type { IssueFilterValues } from '../utils/issueFilters';
import './IssuesPage.scss';
import { placeTypeOrder } from '../../../auth/locations';

const issueTypeLabels: Record<string, string> = {
  perinatal: 'Perinatal',
  maternal: 'Maternal',
  'near-miss': 'Near miss',
};

const reviewLabels: Record<string, string> = {
  pending: 'Pending review',
  reviewed: 'Reviewed',
  cancelled: 'Cancelled',
};

// Text colour class per issue type, for the line under the issue code.
const typeClasses: Record<string, string> = {
  Maternal: 'issues-list__type--maternal',
  Perinatal: 'issues-list__type--perinatal',
  'Near miss': 'issues-list__type--near-miss',
};

// The tabs above the table; each one sets the review filter.
const reviewTabs = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Waiting for review' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'cancelled', label: 'Cancelled' },
];


const headers = [
  // The type and place show under the code, in the same cell.
  { key: 'code', header: 'Issue' },
  { key: 'dateLogged', header: 'Date logged' },
  { key: 'review', header: 'Review' },
  { key: 'recommendations', header: 'Recommendations' },
  { key: 'stillOpen', header: 'Not closed' },
];

function IssuesPage() {
  const pager = usePager();
  const { currentUser, locations, scope } = useCurrentUser();
  const issuesData = useApiData<StoredIssue[]>(getIssues, []);
  const recommendationsData = useApiData<StoredRecommendation[]>(getStoredRecommendations, []);
  const [filters, setFilters] = useState<IssueFilterValues>(noIssueFilters);
  const [moreOpen, setMoreOpen] = useState(false);
  const canReview = can(currentUser, 'issue.review');
  const today = getToday();

  const placeOptions = locations
    .filter((location) => scope.has(location.name))
    .sort((a, b) => placeTypeOrder.indexOf(a.type) - placeTypeOrder.indexOf(b.type) || a.name.localeCompare(b.name));
  const placeSet = filters.place ? placesWithin([filters.place], locations) : null;

  // Every other filter applies first, so each tab's count matches what it would show.
  const beforeTabs = filterIssues(issuesInScope(issuesData.data, scope), { ...filters, review: '' }, placeSet);
  const tabCount = (value: string) =>
    value === '' ? beforeTabs.length : beforeTabs.filter((issue) => reviewState(issue) === value).length;
  const shown = beforeTabs
    .filter((issue) => filters.review === '' || reviewState(issue) === filters.review)
    .sort((a, b) => b.code.localeCompare(a.code));
  const datesSet = filters.from !== '' || filters.to !== '';
  const showDates = moreOpen || datesSet;

  const rows = shown.map((issue) => {
    const ofIssue = recommendationsData.data.filter((recommendation) => recommendation.issueId === issue.id);
    return {
      id: issue.code,
      code: issue.code,
      issueType: issueTypeLabels[issue.issueType] ?? issue.issueType,
      loggedAt: issue.loggedAt,
      dateLogged: issue.dateLogged,
      review: reviewLabels[reviewState(issue)],
      recommendations: ofIssue.length,
      stillOpen: ofIssue.filter((recommendation) => recommendation.status !== 'Closed' && recommendation.status !== 'Cancelled')
        .length,
    };
  });

  const rowById = new Map(rows.map((row) => [row.id, row]));
  const filtered = JSON.stringify(filters) !== JSON.stringify(noIssueFilters);
  const filteredBeyondTab = JSON.stringify({ ...filters, review: '' }) !== JSON.stringify(noIssueFilters);

  function change(name: keyof IssueFilterValues, value: string) {
    setFilters((current) => ({ ...current, [name]: value }));
    pager.setPage(1);
  }

  function buildReport(extension: 'xlsx' | 'pdf') {
    const chosen = [
      filters.search && `Search: ${filters.search}`,
      filters.issueType && `Type: ${issueTypeLabels[filters.issueType]}`,
      filters.place && `Place: ${filters.place}`,
      filters.review && `Review: ${reviewLabels[filters.review]}`,
      (filters.from || filters.to) && `Logged: ${filters.from || '…'} to ${filters.to || '…'}`,
    ].filter(Boolean);
    return {
      fileName: `mpdsr-issues-${today}.${extension}`,
      title: 'MPDSR issues',
      details: [
        `Generated ${today}${currentUser ? ` by ${currentUser.fullName}` : ''}`,
        chosen.length ? chosen.join(' · ') : 'All issues in your places',
      ],
      sections: [
        {
          title: `${rows.length} issue(s)`,
          head: ['Issue', 'Type', 'Logged at', 'Date logged', 'Review', 'Recommendations', 'Not closed'],
          rows: rows.map((row) => [
            row.code,
            row.issueType,
            row.loggedAt,
            row.dateLogged,
            row.review,
            row.recommendations,
            row.stillOpen,
          ]),
        },
      ],
    };
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Issues</h1>
          <p className="page-subtitle">Issues logged at your places, and their recommendations.</p>
        </div>
        <DownloadMenu build={buildReport} disabled={rows.length === 0} />
      </div>

      {(issuesData.failed || recommendationsData.failed) && (
        <ApiErrorNotice error={issuesData.error ?? recommendationsData.error} />
      )}

      <section className="issues-list" aria-label="Issues list">
        <div className="issues-list__tabs" role="tablist" aria-label="Review">
          {reviewTabs.map((tab) => {
            const selected = filters.review === tab.value;
            return (
              <button
                key={tab.value || 'all'}
                type="button"
                role="tab"
                aria-selected={selected}
                className={`issues-list__tab${selected ? ' issues-list__tab--on' : ''}`}
                onClick={() => change('review', tab.value)}
              >
                {tab.label}
                <span className="issues-list__count">{tabCount(tab.value)}</span>
              </button>
            );
          })}
        </div>

        <div className="issue-filters">
          <Search
            id="issueSearch"
            size="md"
            labelText="Search"
            placeholder="Search by code, place or cause"
            value={filters.search}
            onChange={(event) => change('search', event.target.value)}
          />
          <Select
            id="issueTypeFilter"
            labelText="Type"
            hideLabel
            value={filters.issueType}
            onChange={(event) => change('issueType', event.target.value)}
          >
            <SelectItem value="" text="All types" />
            {Object.entries(issueTypeLabels).map(([value, text]) => (
              <SelectItem key={value} value={value} text={text} />
            ))}
          </Select>
          <Select
            id="issuePlaceFilter"
            labelText="Place"
            hideLabel
            value={filters.place}
            onChange={(event) => change('place', event.target.value)}
          >
            <SelectItem value="" text="All places" />
            {placeOptions.map((location) => (
              <SelectItem key={location.id} value={location.name} text={location.name} />
            ))}
          </Select>
          <span className="issue-filters__actions">
            <Button
              kind="ghost"
              size="md"
              aria-expanded={showDates}
              aria-controls="issueDates"
              renderIcon={showDates ? ChevronUp : ChevronDown}
              disabled={datesSet}
              onClick={() => setMoreOpen((open) => !open)}
            >
              More filters (dates)
            </Button>
            {filteredBeyondTab && (
              <Button
                kind="ghost"
                size="md"
                onClick={() => {
                  setFilters({ ...noIssueFilters, review: filters.review });
                  pager.setPage(1);
                }}
              >
                Clear filters
              </Button>
            )}
          </span>
        </div>

        {showDates && (
          <div id="issueDates" className="issue-filters issue-filters--dates">
            <TextInput
              id="issueFrom"
              type="date"
              labelText="Logged from"
              value={filters.from}
              max={filters.to || today}
              onChange={(event) => change('from', event.target.value)}
            />
            <TextInput
              id="issueTo"
              type="date"
              labelText="Logged to"
              value={filters.to}
              min={filters.from}
              max={today}
              onChange={(event) => change('to', event.target.value)}
            />
          </div>
        )}

      {issuesData.loading || recommendationsData.loading ? (
        <DataTableSkeleton columnCount={6} rowCount={4} />
      ) : (
        <DataTable rows={rows} headers={headers} isSortable>
          {({ rows, headers, getHeaderProps, getRowProps, getTableProps, getCellProps }) => (
            <TableContainer description={`${rows.length} issue(s)${filtered ? ' match the filters' : ''}`}>
              <Table {...getTableProps()} aria-label="Issues">
                <TableHead>
                  <TableRow>
                    {headers.map((header) => {
                      const { key, ...headerProps } = getHeaderProps({ header });
                      return (
                        <TableHeader key={key} {...headerProps}>
                          {header.header}
                        </TableHeader>
                      );
                    })}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={headers.length}>
                        {filtered ? 'No issues match these filters.' : 'No issues logged at your places yet.'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    pageOf(rows, pager.page, pager.pageSize).map((row) => {
                      const { key, ...rowProps } = getRowProps({ row });
                      return (
                        <TableRow key={key} {...rowProps}>
                          {row.cells.map((cell) => {
                            const { key: cellKey, ...cellProps } = getCellProps({ cell });
                            return (
                              <TableCell key={cellKey} {...cellProps}>
                                {cell.info.header === 'code' ? (
                                  <span className="issues-list__issue">
                                    <Link className="issues-list__code" to={`/issues/${row.id}`}>
                                      {cell.value}
                                    </Link>
                                    <span className="issues-list__detail">
                                      <span className={typeClasses[rowById.get(row.id)?.issueType ?? ''] ?? ''}>
                                        {rowById.get(row.id)?.issueType}
                                      </span>{' '}
                                      · {rowById.get(row.id)?.loggedAt}
                                    </span>
                                  </span>
                                ) : cell.info.header === 'review' ? (
                                  cell.value === 'Pending review' && canReview ? (
                                    <Link className="issues-list__review" to={`/issues/${row.id}/review`}>
                                      Review case <ArrowRight size={16} aria-hidden="true" />
                                    </Link>
                                  ) : (
                                    <Tag
                                      type={cell.value === 'Reviewed' ? 'green' : cell.value === 'Cancelled' ? 'gray' : 'purple'}
                                      size="sm"
                                    >
                                      {cell.value}
                                    </Tag>
                                  )
                                ) : cell.info.header === 'stillOpen' && cell.value > 0 ? (
                                  <span className="issues-list__open">{cell.value}</span>
                                ) : (
                                  cell.value
                                )}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
              <TablePager total={rows.length} pager={pager} />
            </TableContainer>
          )}
        </DataTable>
      )}
      </section>
    </div>
  );
}

export default IssuesPage;