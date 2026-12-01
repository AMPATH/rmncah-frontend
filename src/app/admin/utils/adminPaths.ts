import type { ModuleCode } from '../services/platformApi';

// Where each programme's pages live in platform administration.
const segment: Record<Exclude<ModuleCode, 'PLATFORM'>, string> = { MPDSR: 'mpdsr', EMONC: 'emonc' };

// The people who hold a role in the programme; without one, everybody.
export function usersPath(module?: ModuleCode) {
  if (!module) return '/platform/users';
  return module === 'PLATFORM' ? '/platform/admins' : `/platform/${segment[module]}/users`;
}

// The programme's roles; platform roles are listed with all roles.
export function rolesPath(module?: ModuleCode) {
  return !module || module === 'PLATFORM' ? '/platform/roles' : `/platform/${segment[module]}/roles`;
}

export function newRolePath(module?: ModuleCode) {
  return module ? `/platform/roles/new?module=${module}` : '/platform/roles/new';
}
