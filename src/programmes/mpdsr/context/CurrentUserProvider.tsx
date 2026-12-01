import { useState } from 'react';
import type { ReactNode } from 'react';
import type { User } from '../features/issues/types/issue.types';
import { useApiData } from '../hooks/useApiData';
import { getUsers } from '../auth/userService';
import { getLocations, placesWithin } from '../auth/locations';
import { getBackendPlaceTree } from '../auth/backendLocations';
import { chosenPlace, mpdsrPlaces, userAt } from '../auth/backendIdentity';
import { setWorkingPlaceId } from '../api/workingPlace';
import { USES_BACKEND } from '../config/dataSource';
import { useAuth } from '../../../app/auth/hooks/useAuth';
import { CAN_ACT_AS, CurrentUserContext } from './currentUserContext';

const STORAGE_KEY = 'mpdsr.actingAsUserId';
const PLACE_KEY = 'mpdsr.workingPlaceId';

function readStored(key: string, allowed = true): string {
  if (!allowed) return '';
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function store(key: string, value: string) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // Storage blocked: the choice lasts until the page is reloaded.
  }
}

function sameEmail(a: string | undefined, b: string) {
  return (a ?? '').trim().toLowerCase() === b.trim().toLowerCase();
}

// MPDSR on db.json: the person is the db.json user with the signed-in email.
export function LocalCurrentUserProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const { data: users, loading, failed: usersFailed, reload: reloadUsers } = useApiData<User[]>(getUsers, []);
  const { data: locations, failed: locationsFailed, reload: reloadLocations } = useApiData(getLocations, []);
  const [actingAsId, setStoredId] = useState(() => readStored(STORAGE_KEY, CAN_ACT_AS));

  // The MPDSR user is the person who signed in, matched by email.
  const signedInEmail = state.status === 'signedIn' ? state.user.email : '';
  const signedInUser =
    users.find((user) => user.deleted !== true && signedInEmail !== '' && sameEmail(user.email, signedInEmail)) ?? null;

  function setCurrentUserId(id: string) {
    if (!CAN_ACT_AS) return;
    setStoredId(id);
    store(STORAGE_KEY, id);
  }

  const actingAs = CAN_ACT_AS ? (users.find((user) => user.id === actingAsId) ?? null) : null;
  const currentUser = actingAs ?? signedInUser;
  const scope = placesWithin(currentUser?.assignedLocations ?? [], locations);

  function reloadSetup() {
    reloadUsers();
    reloadLocations();
  }

  return (
    <CurrentUserContext.Provider
      value={{
        currentUser,
        signedInUser,
        isActingAs: actingAs !== null && actingAs.id !== signedInUser?.id,
        users,
        locations,
        scope,
        ready: !loading,
        setupFailed: usersFailed || locationsFailed,
        setCurrentUserId,
        reloadSetup,
      }}
    >
      {children}
    </CurrentUserContext.Provider>
  );
}

async function loadBackendPlaces() {
  return (await getBackendPlaceTree()).locations;
}

// MPDSR on the backend: the person, their roles and their places come from /auth/me/access.
// Someone with MPDSR roles at several places works at one at a time, chosen in the top bar.
export function BackendCurrentUserProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const { data: locations, loading, failed, reload } = useApiData(loadBackendPlaces, []);
  const [chosenId, setChosenId] = useState(() => readStored(PLACE_KEY));

  const account = state.status === 'signedIn' ? state.user : null;
  const places = account ? mpdsrPlaces(account) : [];
  const chosen = chosenPlace(places, chosenId);
  const currentUser = account && chosen ? userAt(account, chosen) : null;

  // Set while rendering, not in an effect: the pages below load their data in their own
  // effects, which run before this component's, and each request must carry the place.
  setWorkingPlaceId(chosen?.organizationAssignmentId ?? '');

  function choose(id: string) {
    setChosenId(id);
    store(PLACE_KEY, id);
  }

  return (
    <CurrentUserContext.Provider
      value={{
        currentUser,
        signedInUser: currentUser,
        isActingAs: false,
        // Only admins can list users on the backend today, so MPDSR knows just this person.
        users: currentUser ? [currentUser] : [],
        locations,
        scope: placesWithin(currentUser?.assignedLocations ?? [], locations),
        ready: !loading,
        setupFailed: failed,
        setCurrentUserId: () => {},
        reloadSetup: reload,
        placeChoice: { places, chosen, choose },
      }}
    >
      {children}
    </CurrentUserContext.Provider>
  );
}

export const CurrentUserProvider = USES_BACKEND ? BackendCurrentUserProvider : LocalCurrentUserProvider;
