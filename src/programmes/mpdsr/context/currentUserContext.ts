import { createContext, useContext } from 'react';
import type { User } from '../features/issues/types/issue.types';
import type { Location } from '../auth/locations';
import type { MpdsrPlace } from '../auth/backendIdentity';
import { USES_BACKEND } from '../config/dataSource';

// "Acting as" lets developers try other roles. It is only there in development (npm run dev),
// never in a production build, where people are always themselves. On the backend it is off:
// the backend answers only for the person who signed in, so test with test accounts instead.
export const CAN_ACT_AS = import.meta.env.DEV && !USES_BACKEND;

// On the backend, the places the person holds an MPDSR role at, and which one they work at now.
export interface PlaceChoice {
  places: MpdsrPlace[];
  chosen: MpdsrPlace | null;
  choose: (organizationAssignmentId: string) => void;
}

export interface CurrentUserValue {
  // Who the pages act for: the signed-in person, or in development the "acting as" choice.
  currentUser: User | null;
  // The MPDSR user whose email matches the signed-in account, or null if there is none.
  signedInUser: User | null;
  isActingAs: boolean;
  users: User[];
  locations: Location[];
  scope: Set<string>;
  ready: boolean;
  // The users or places could not be loaded, so who the person is in MPDSR is not known.
  setupFailed: boolean;
  setCurrentUserId: (id: string) => void;
  reloadSetup: () => void;
  // Only on the backend.
  placeChoice?: PlaceChoice;
}

export const CurrentUserContext = createContext<CurrentUserValue | null>(null);

export function useCurrentUser(): CurrentUserValue {
  const value = useContext(CurrentUserContext);

  if (!value) {
    throw new Error('useCurrentUser must be used inside <CurrentUserProvider>');
  }

  return value;
}
