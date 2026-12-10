import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Button, ComboBox, InlineNotification } from '@carbon/react';
import { can } from '../../../auth/permissions';
import { useCurrentUser } from '../../../context/currentUserContext';
import { issuesInScope, recommendationsInScope } from '../../../auth/scope';
import { placesWithin } from '../../../auth/locations';
import { getIssues, getStoredRecommendations } from '../../issues/services/issueService';
import type { StoredIssue, StoredRecommendation } from '../../issues/services/issueService';
import { getToday } from '../../../utils/dates';
import { useApiData } from '../../../hooks/useApiData';
import { WITHOUT_PLACE_ID } from '../../../auth/backendIdentity';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import LoadingCards from '../../../components/shared/LoadingCards';
import SummaryCard from '../components/SummaryCard';
import { MonthlyBars, PlaceBars, StatusDonut, TypeDonut } from '../components/OverviewCharts';
import { monthlyCounts, statusSplit, topPlaces, typeSplit } from '../utils/chartFigures';
import FacilityTable from '../components/FacilityTable';
import { countIn, facilityRows, periodsFor, trackedTypes } from '../utils/trackerFigures';
import type { DateField, PeriodKey } from '../utils/trackerFigures';
import './OverviewPage.scss';
import '../components/Tracker.scss';
import { placeTypeLabels, placeTypeOrder } from '../../../auth/locations';

const decisionsByRole: Partial<Record<string, { status: string; text: string }>> = {
  FACILITY_CHAIR: { status: 'Pending approval', text: 'plus work waiting for your approval' },
  PCN_COORDINATOR: { status: 'Overdue', text: 'plus overdue work for you to reassign' },
};

const generalRoles = ['FACILITY_CHAIR', 'PCN_COORDINATOR', 'SUBCOUNTY_COORDINATOR', 'COUNTY_SURVEILLANCE_LEAD'];


interface PlaceItem {
  name: string;
  label: string;
  detail: string;
}

// A PCN Coordinator has no place to give an overview of: their work is the escalations.
function OverviewPage() {
  const { placeChoice } = useCurrentUser();
  if (placeChoice.chosen?.organizationAssignmentId === WITHOUT_PLACE_ID) return <Navigate to="/actions/overdue" replace />;
  return <PlaceOverviewPage />;
}

function PlaceOverviewPage() {
  const navigate = useNavigate();
  const { currentUser, locations, scope, ready } = useCurrentUser();
  const issuesData = useApiData<StoredIssue[]>(getIssues, []);
  const recommendationsData = useApiData<StoredRecommendation[]>(getStoredRecommendations, []);
  const [place, setPlace] = useState('');
  // Counts go by the date each issue was logged.
  const dateField: DateField = 'dateLogged';
  const [tablePeriod, setTablePeriod] = useState<PeriodKey>('this-week');

  if (ready && !currentUser) {
    return (
      <div className="page">
        <InlineNotification
          kind="info"
          lowContrast
          hideCloseButton
          title="Choose a user"
          subtitle='Open the profile icon (top right) and pick a user under "Acting as" to see their overview.'
        />
      </div>
    );
  }

  const loading = !ready || issuesData.loading || recommendationsData.loading;
  const failed = issuesData.failed || recommendationsData.failed;
  const places = currentUser?.assignedLocations.join(', ') ?? '';
  const today = getToday();

  const general = currentUser !== null && generalRoles.includes(currentUser.role);
  const decisions = currentUser && !general ? decisionsByRole[currentUser.role] : undefined;

  const placeOptions = locations
    .filter((location) => scope.has(location.name))
    .sort(
      (a, b) =>
        placeTypeOrder.indexOf(a.type) - placeTypeOrder.indexOf(b.type) || a.name.localeCompare(b.name)
    );
  // The place search: each place with its type and the place above it, so "Turbo" the sub-county and
  // "Turbo Sub-County Hospital" can be told apart.
  const allPlaces: PlaceItem = { name: '', label: general ? 'All my places' : 'All', detail: '' };
  const placeItems: PlaceItem[] = [
    allPlaces,
    ...placeOptions.map((location) => ({
      name: location.name,
      label: location.name,
      detail: [placeTypeLabels[location.type] ?? location.type, location.parent].filter(Boolean).join(' · '),
    })),
  ];
  const chosenItem = placeItems.find((item) => item.name === place) ?? allPlaces;
  const chosenPlaces = place ? placesWithin([place], locations) : null;
  const inPlace = (issue: StoredIssue) => chosenPlaces === null || chosenPlaces.has(issue.loggedAt);

  const inScope = recommendationsInScope(recommendationsData.data, issuesData.data, scope, currentUser).filter(
    (recommendation) => recommendation.status !== 'Cancelled'
  );
  const mine = general
    ? inScope
    : inScope.filter(
        (recommendation) =>
          recommendation.status !== 'Pending review' &&
          (recommendation.responsiblePersonId === currentUser?.id || recommendation.status === decisions?.status)
      );
  const myIssueIds = new Set(mine.map((recommendation) => recommendation.issueId));
  const shownIssues = (
    general
      ? issuesInScope(issuesData.data, scope)
      : issuesData.data.filter((issue) => issue.loggedById === currentUser?.id || myIssueIds.has(issue.id))
  ).filter((issue) => issue.cancelled !== true && inPlace(issue));

  const periods = periodsFor(today);
  const facilityPeriod = periods.find((period) => period.key === tablePeriod) ?? periods[1];
  const facilities = facilityRows(shownIssues, dateField, facilityPeriod, locations);
  const thisMonth = periods.find((period) => period.key === 'this-month') ?? periods[periods.length - 1];
  // The recommendations behind the issues shown, so the place filter applies to them too.
  const shownIssueIds = new Set(shownIssues.map((issue) => issue.id));
  const shownRecommendations = mine.filter((recommendation) => shownIssueIds.has(recommendation.issueId));

  return (
    <div className="page">
      <div className="overview-header">
        <div>
          <h1>Overview</h1>
          {currentUser && (
            <p className="page-subtitle">
              {general ? `All work in ${places} and the places under it` : `Your work · ${currentUser.level} · ${places}`}
            </p>
          )}
        </div>
        {can(currentUser, 'issue.log') && <Button onClick={() => navigate('/issues/new')}>Log issue</Button>}
      </div>

      <div className="overview-filters overview-filters--sticky">
        <ComboBox<PlaceItem>
          id="overviewPlace"
          titleText="Place"
          placeholder="Type to find a place"
          items={placeItems}
          selectedItem={chosenItem}
          itemToString={(item) => item?.label ?? ''}
          itemToElement={(item) => (
            <span className="place-option">
              <span>{item.label}</span>
              {item.detail && <span className="place-option__detail">{item.detail}</span>}
            </span>
          )}
          shouldFilterItem={({ item, inputValue }) => {
            const typed = (inputValue ?? '').trim().toLowerCase();
            // Opening the list with a place already chosen shows the whole list again.
            if (!typed || typed === chosenItem.label.toLowerCase()) return true;
            return `${item.label} ${item.detail}`.toLowerCase().includes(typed);
          }}
          onChange={({ selectedItem }) => setPlace(selectedItem?.name ?? '')}
        />
      </div>

      {failed && <ApiErrorNotice error={issuesData.error ?? recommendationsData.error} />}

      {loading ? (
        <LoadingCards count={4} />
      ) : (
        <>
          <div className="summary-cards">
            {trackedTypes.map(({ type, label }) => (
              <SummaryCard
                key={type}
                title={label}
                type={type}
                cells={periods.map((period) => ({ period, count: countIn(shownIssues, type, dateField, period) }))}
              />
            ))}
          </div>

          <div className="overview-charts overview-charts--halves">
            <TypeDonut points={typeSplit(shownIssues, thisMonth)} note={thisMonth.label} />
            <StatusDonut
              points={statusSplit(shownRecommendations)}
              note={general ? 'All recommendations in your places' : 'Your recommendations'}
            />
          </div>

          <div className="overview-charts overview-charts--wide-left">
            <MonthlyBars points={monthlyCounts(shownIssues, today)} note="Last 6 months, by date logged" />
            <PlaceBars points={topPlaces(facilities)} note={`${facilityPeriod.label}, top 5`} />
          </div>

          <FacilityTable
            rows={facilities}
            periods={periods}
            period={facilityPeriod}
            onPeriodChange={setTablePeriod}
          />
        </>
      )}
    </div>
  );
}

export default OverviewPage;