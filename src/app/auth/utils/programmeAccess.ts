import type { AuthUser, ProgrammeModule } from '../services/authApi';

// A programme is available only when the backend confirms a role in that programme.
export function canOpenProgramme(user: AuthUser | null, module: ProgrammeModule): boolean {
  if (!user || !user.roles) return false;
  return user.roles.some((role) => role.module === module);
}