import { createContext, useContext } from 'react';
import type { User } from '../features/issues/types/issue.types';
import type { Location } from '../auth/locations';
import type { MpdsrPlace } from '../auth/backendIdentity';
// The places the person holds an MPDSR role at, and which one they work at now.
export interface PlaceChoice {
  places: MpdsrPlace[];
  chosen: MpdsrPlace | null;
  choose: (organizationAssignmentId: string) => void;
}

export interface CurrentUserValue {
  // The signed-in person, working at their chosen place; null with no MPDSR role.
  currentUser: User | null;
  // Only the signed-in person: MPDSR cannot list other users on the backend.
  users: User[];
  locations: Location[];
  scope: Set<string>;
  ready: boolean;
  // The places could not be loaded.
  setupFailed: boolean;
  // Why, for the notice.
  setupError?: unknown;
  // Some place lists failed and the person's own places stand in: why, for a warning.
  placesProblem?: unknown;
  reloadSetup: () => void;
  placeChoice: PlaceChoice;
}

export const CurrentUserContext = createContext<CurrentUserValue | null>(null);

export function useCurrentUser(): CurrentUserValue {
  const value = useContext(CurrentUserContext);

  if (!value) {
    throw new Error('useCurrentUser must be used inside <CurrentUserProvider>');
  }

  return value;
}
