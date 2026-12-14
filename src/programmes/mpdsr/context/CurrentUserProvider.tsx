import { useState } from 'react';
import type { ReactNode } from 'react';
import { useApiData } from '../hooks/useApiData';
import { placesWithin } from '../auth/locations';
import { getBackendPlaceTree } from '../auth/backendLocations';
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

async function loadBackendPlaces() {
  return (await getBackendPlaceTree()).locations;
}

// The person, their roles and their places come from /auth/me/access. Someone with MPDSR roles
// at several places works at one at a time, chosen in the top bar.
export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const { data: locations, loading, failed, reload } = useApiData(loadBackendPlaces, []);
  const [chosenId, setChosenId] = useState(() => readStored(PLACE_KEY));

  const account = state.status === 'signedIn' ? state.user : null;
  const places = account ? mpdsrPlaces(account) : [];
  const chosen = chosenPlace(places, chosenId);
  const currentUser = account && chosen ? userAt(account, chosen) : null;

  // Set while rendering, not in an effect: the pages below load their data in their own
  // effects, which run before this component's, and each request must carry the place.
  setWorkingPlaceId(backendPlaceId(chosen));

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
        reloadSetup: reload,
        placeChoice: { places, chosen, choose },
      }}
    >
      {children}
    </CurrentUserContext.Provider>
  );
}

