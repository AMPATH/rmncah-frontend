import { useEffect, useState } from 'react';
import { useAuth } from '../auth/hooks/useAuth';
import { canOpenProgramme } from '../auth/utils/programmeAccess';
import { canManageUsers } from '../admin/services/platformApi';
import { manageUsers, programmes, type Destination } from './destinations';

// Where the signed-in person can go, in the order shown on the welcome page.
// `checked` is false until we know whether they are a System Administrator.
export function useDestinations(): { destinations: Destination[]; checked: boolean } {
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const [isAdmin, setIsAdmin] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void canManageUsers().then((result) => {
      if (cancelled) return;
      setIsAdmin(result);
      setChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const available = programmes.filter((programme) => canOpenProgramme(user, programme.module));
  return { destinations: isAdmin ? [...available, manageUsers] : available, checked };
}

// True for someone with more than one place to go, who can use the welcome page to switch.
export function useCanSwitchProgramme(): boolean {
  const { destinations, checked } = useDestinations();
  return checked && destinations.length > 1;
}
