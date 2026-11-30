import type { BackendUser, ModuleCode } from '../services/platformApi';
import { fullName, type HeldRole } from './roleRules';

export interface UserRow {
  user: BackendUser;
  roles: HeldRole[];
}

export interface PlatformUserFilters {
  search: string;
  module: ModuleCode | '';
  status: BackendUser['status'] | '';
}

export const noFilters: PlatformUserFilters = { search: '', module: '', status: '' };

// Matches name, email or phone; module means the user holds a role in it.
export function filterRows(rows: UserRow[], filters: PlatformUserFilters): UserRow[] {
  const search = filters.search.trim().toLowerCase();
  return rows.filter(({ user, roles }) => {
    if (filters.status && user.status !== filters.status) return false;
    if (filters.module && !roles.some((held) => held.role.module === filters.module)) return false;
    if (!search) return true;
    return [fullName(user), user.email, user.phoneNumber ?? ''].some((text) => text.toLowerCase().includes(search));
  });
}

export function sortByName(rows: UserRow[]): UserRow[] {
  return [...rows].sort((a, b) => fullName(a.user).localeCompare(fullName(b.user)));
}
