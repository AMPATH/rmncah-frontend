import { useAuth } from '../auth/hooks/useAuth';
import { canOpenProgramme, isSystemAdmin } from '../auth/utils/programmeAccess';
import { manageUsers, programmes, type Destination } from './destinations';

// Where the signed-in person can go, in the order shown on the welcome page. Worked out from the
// access the backend gave at sign-in, so no extra request is made.
export function useDestinations(): { destinations: Destination[]; checked: boolean } {
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const available = programmes.filter((programme) => canOpenProgramme(user, programme.module));
  return {
    destinations: isSystemAdmin(user) ? [...available, manageUsers] : available,
    checked: user !== null && user.roles !== undefined,
  };
}

// True for someone with more than one place to go, who can use the welcome page to switch.
export function useCanSwitchProgramme(): boolean {
  const { destinations, checked } = useDestinations();
  return checked && destinations.length > 1;
}
