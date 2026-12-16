import { useState } from 'react';
import type { ReactNode } from 'react';
import { useApiData } from '../hooks/useApiData';
import { placesWithin } from '../auth/locations';
import { getBackendPlaceTree, setOwnPlaces } from '../auth/backendLocations';
import type { Location } from '../auth/locations';
import type { AuthUser } from '../../../app/auth/services/authApi';
import { backendPlaceId, chosenPlace, mpdsrPlaces, userAt } from '../auth/backendIdentity';
import { setWorkingPlaceId } from '../api/workingPlace';
import { useAuth } from '../../../app/auth/hooks/useAuth';
import { CurrentUserContext } from './currentUserContext';

// The place chosen in this tab, kept for this tab only and cleared on sign-out, so the next person
// signing in here doesn't start at someone else's place.
const PLACE_KEY = 'mpdsr.workingPlaceId';

function readStored(key: string): string {
  try {
    return sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function store(key: string, value: string) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    // Storage blocked: the choice lasts until the page is reloaded.
  }
}

const TYPE_OF_LEVEL: Record<string, Location['type']> = {
  COUNTY: 'county',
  SUB_COUNTY: 'sub-county',
  FACILITY: 'facility',
  COMMUNITY: 'community-unit',
};

// The places in the person's sign-in where they hold an MPDSR role.
function ownPlacesOf(account: AuthUser | null): Location[] {
  return (account?.places ?? [])
    .filter((place) => place.place !== null && place.roles.some((role) => role.module === 'MPDSR'))
    .map((place) => ({ id: place.place!.id, name: place.place!.name, type: TYPE_OF_LEVEL[place.level], parent: '' }));
}

async function loadBackendPlaces() {
  const tree = await getBackendPlaceTree();
  return { locations: tree.locations, problem: tree.problem };
}

// The person, their roles and their places come from /auth/me/access. Someone with MPDSR roles
// at several places works at one at a time, chosen in the top bar.
export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const account = state.status === 'signedIn' ? state.user : null;
  // Set while rendering, before the place lists load below, so a failed list can fall back to them.
  setOwnPlaces(ownPlacesOf(account));
  const [chosenId, setChosenId] = useState(() => readStored(PLACE_KEY));

  const places = account ? mpdsrPlaces(account) : [];
  const chosen = chosenPlace(places, chosenId);
  const currentUser = account && chosen ? userAt(account, chosen) : null;

  // Set while rendering, not in an effect: the pages below load their data in their own
  // effects, which run before this component's, and each request must carry the place.
  setWorkingPlaceId(backendPlaceId(chosen));

  // The backend answers the place lists for the working place, so they load again on a switch.
  const { data, loading, failed, error, reload } = useApiData(
    loadBackendPlaces,
    { locations: [] as Location[], problem: undefined as unknown },
    [chosen?.organizationAssignmentId ?? ''],
  );
  const locations = data.locations;

  function choose(id: string) {
    setChosenId(id);
    store(PLACE_KEY, id);
  }

  return (
    <CurrentUserContext.Provider
      value={{
        currentUser,
        // Only admins can list users on the backend, so MPDSR knows just this person.
        users: currentUser ? [currentUser] : [],
        locations,
        scope: placesWithin(currentUser?.assignedLocations ?? [], locations),
        ready: !loading,
        setupFailed: failed,
        setupError: error,
        placesProblem: data.problem,
        reloadSetup: reload,
        placeChoice: { places, chosen, choose },
      }}
    >
      {children}
    </CurrentUserContext.Provider>
  );
}

