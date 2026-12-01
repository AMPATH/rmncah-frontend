import type { AuthUser } from '../../../app/auth/services/authApi'
import { roles, type UserRole } from './roles'

const emoncRoleMap: Record<string, UserRole> = {
  PROGRAM_LEAD: 'program-lead',
  COUNTY_MENTOR_RH: 'county-mentor',
  MENTOR: 'mentor',
  MENTEE: 'mentee',
}

export function getEmoncRoles(user: AuthUser | null): UserRole[] {
  if (!user?.roles) return []

  const assignedRoles = new Set(
    user.roles
      .filter((role) => role.module === 'EMONC')
      .map((role) => emoncRoleMap[role.code])
      .filter((role): role is UserRole => role !== undefined),
  )

  return roles
    .map((role) => role.id)
    .filter((role) => role !== 'admin' && assignedRoles.has(role))
}
