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
import ActionTiles from '../components/ActionTiles';
import TypeCard from '../components/TypeCard';
import MonthlyChart from '../components/MonthlyChart';
import StatusPie from '../components/StatusPie';
import PlacesTable from '../components/PlacesTable';
import { statusSplit, typeColours } from '../utils/chartFigures';
import { facilityRows } from '../utils/trackerFigures';
import {
  actionCounts,
  monthlySeries,
  overviewPeriod,
  overviewPeriodChoices,
  typeFigures,
  type OverviewPeriodKey,
} from '../utils/overviewPeriods';
import './OverviewPage.scss';
import '../components/Tracker.scss';
import '../components/Overview.scss';
import { placeTypeLabels, placeTypeOrder } from '../../../auth/locations';

const decisionsByRole: Partial<Record<string, { status: string; text: string }>> = {
  FACILITY_CHAIR: { status: 'Pending approval', text: 'plus work waiting for your approval' },
  PCN_COORDINATOR: { status: 'Overdue', text: 'plus overdue work for you to reassign' },
};

const generalRoles = ['FACILITY_CHAIR', 'PCN_COORDINATOR', 'SUBCOUNTY_COORDINATOR', 'COUNTY_SURVEILLANCE_LEAD'];

// The pie's colours and names: one clear colour for each status.
const pieStatuses: Record<string, { label: string; colour: string }> = {
  'Pending review': { label: 'Pending review', colour: '#6f6f6f' },
  'Pending acceptance': { label: 'Pending acceptance', colour: '#a56eff' },
  Open: { label: 'Open', colour: '#0f62fe' },
  'In progress': { label: 'In progress', colour: '#1192e8' },
  'Pending approval': { label: 'Pending approval', colour: '#f1c21b' },
  Overdue: { label: 'Overdue', colour: '#da1e28' },
  Closed: { label: 'Closed', colour: '#24a148' },
};
const PERIOD_KEY = 'mpdsr.overview.period';
const typeNameOf = { maternal: 'Maternal', perinatal: 'Perinatal', 'near-miss': 'Near miss' } as const;

function savedPeriod(): OverviewPeriodKey {
  try {
    const saved = localStorage.getItem(PERIOD_KEY);
    return overviewPeriodChoices.some((choice) => choice.key === saved) ? (saved as OverviewPeriodKey) : 'this-month';
  } catch {
    return 'this-month';
  }
}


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
  const [periodKey, setPeriodKey] = useState<OverviewPeriodKey>(savedPeriod);

  function choosePeriod(key: OverviewPeriodKey) {
    setPeriodKey(key);
    try {
      localStorage.setItem(PERIOD_KEY, key);
    } catch {
      // Storage blocked: the choice lasts until the page is left.
    }
  }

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

  // Everything below counts in one period, by the date each issue was logged.
  const period = overviewPeriod(periodKey, today);
  const placeRows = facilityRows(shownIssues, 'dateLogged', period, locations);
  // The recommendations behind the issues shown, so the place filter applies to them too.
  const shownIssueIds = new Set(shownIssues.map((issue) => issue.id));
  const shownRecommendations = mine.filter((recommendation) => shownIssueIds.has(recommendation.issueId));
  const events = recommendationsData.data.flatMap((recommendation) => recommendation.backend?.events ?? []);
  const monthly = monthlySeries(shownIssues, today);
  const figures = typeFigures(shownIssues, period, today);
  const trendMax = Math.max(1, ...figures.flatMap((figure) => figure.months));
  const slices = statusSplit(shownRecommendations).map((point) => ({
    label: pieStatuses[point.group]?.label ?? point.group,
    value: point.value,
    colour: pieStatuses[point.group]?.colour ?? '#8d8d8d',
  }));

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

      {!loading && <ActionTiles tiles={actionCounts(shownRecommendations, events, today)} />}

      <div className="overview-filters overview-filters--sticky overview-toolbar">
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
        <div className="period-switch">
          <span className="period-switch__label" id="periodLabel">
            Period
          </span>
          <div className="view-switch view-switch--period" role="group" aria-labelledby="periodLabel">
            {overviewPeriodChoices.map((choice) => (
              <button key={choice.key} type="button" aria-pressed={periodKey === choice.key} onClick={() => choosePeriod(choice.key)}>
                {choice.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {failed && <ApiErrorNotice error={issuesData.error ?? recommendationsData.error} />}

      {loading ? (
        <LoadingCards count={4} />
      ) : (
        <>
          <div className="type-cards">
            {figures.map((figure) => (
              <TypeCard
                key={figure.type}
                figure={figure}
                colour={typeColours[typeNameOf[figure.type]]}
                months={monthly.months}
                scaleMax={trendMax}
              />
            ))}
          </div>

          <div className="overview-chart-row">
            <MonthlyChart data={monthly} colours={typeColours} />
            <StatusPie
              slices={slices}
              note={`${shownRecommendations.length} ${general ? 'in your places' : 'of yours'}`}
            />
          </div>

          <PlacesTable
            rows={placeRows}
            periodLabel={period.label}
            colours={{ maternal: typeColours.Maternal, perinatal: typeColours.Perinatal, nearMiss: typeColours['Near miss'] }}
          />
        </>
      )}
    </div>
  );
}

export default OverviewPage;