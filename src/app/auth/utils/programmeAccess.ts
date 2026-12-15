import type { AuthUser, ProgrammeModule } from '../services/authApi';

// A programme is available only when the backend confirms a role in that programme.
export function canOpenProgramme(user: AuthUser | null, module: ProgrammeModule): boolean {
  if (!user || !user.roles) return false;
  return user.roles.some((role) => role.module === module);
}

// Platform administration is for someone the backend lets manage users: a platform role with
// platform.users.read, or the System Administrator role. Unknown access means no access.
// Whether the person's platform roles include this permission. Unknown access means no.
export function hasPlatformPermission(user: AuthUser | null, code: string): boolean {
  return user?.platformPermissions?.includes(code) ?? false;
}

export function isSystemAdmin(user: AuthUser | null): boolean {
  if (!user) return false;
  if (user.platformPermissions?.includes('platform.users.read')) return true;
  return (user.roles ?? []).some((role) => role.code === 'SYSTEM_ADMIN' && role.module === 'PLATFORM');
}

/**
 * Where to send someone after sign-in. A saved destination under /platform is
 * only honoured for a system administrator; everyone else goes to the
 * programme selection page, which lists only what they can open.
 */
export function resolvePostLoginPath(from: string, user: AuthUser | null): string {
  const isPlatformPath = from === '/platform' || from.startsWith('/platform/');
  if (isPlatformPath && !isSystemAdmin(user)) return '/';
  return from;
}
