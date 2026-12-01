import type { Role } from '../../../auth/permissions';
import type { Location } from '../../../auth/locations';
import type { User } from '../../issues/types/issue.types';
import { countyOfPlace } from '../../issues/utils/responsiblePeople';

export type UserStatusFilter = 'current' | 'active' | 'deactivated' | 'deleted' | 'all';

export interface UserFilterValues {
  search: string;
  role: Role | '';
  county: string;
  status: UserStatusFilter;
}

// By default the list hides deleted users, as the old "Show deleted users" box did.
export const noUserFilters: UserFilterValues = { search: '', role: '', county: '', status: 'current' };

export function userStatus(user: User): 'Active' | 'Deactivated' | 'Deleted' {
  if (user.deleted === true) return 'Deleted';
  return user.active === false ? 'Deactivated' : 'Active';
}

// The counties a user works in, from their assigned places.
export function countiesOf(user: User, locations: Location[]): string[] {
  return [...new Set(user.assignedLocations.map((place) => countyOfPlace(place, locations)).filter(Boolean))];
}

function matchesStatus(user: User, status: UserStatusFilter): boolean {
  const state = userStatus(user);
  if (status === 'all') return true;
  if (status === 'current') return state !== 'Deleted';
  return state.toLowerCase() === status;
}

export function filterUsers(users: User[], filters: UserFilterValues, locations: Location[]): User[] {
  const words = filters.search.trim().toLowerCase();
  return users.filter(
    (user) =>
      matchesStatus(user, filters.status) &&
      (filters.role === '' || user.role === filters.role) &&
      (filters.county === '' || countiesOf(user, locations).includes(filters.county)) &&
      (words === '' ||
        [user.fullName, user.email, user.cadre, ...user.assignedLocations]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(words))),
  );
}
