import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import type { AuthUser } from '../../../../../app/auth/services/authApi.ts'

export interface CreateMentorMenteeInput {
  firstName: string
  lastName: string
  email: string
  phoneNumber?: string
  facilityId: string
  roleCode: 'MENTOR' | 'MENTEE'
  roleExpiresAt?: string
}

function findCountyPlace(user: AuthUser | null) {
  return user?.places?.find(
    (item) =>
      item.level === 'COUNTY' &&
      item.roles.some(
        (role) =>
          role.code === 'COUNTY_MENTOR_RH' && role.module === 'EMONC',
      ),
  )
}

export function findCountyAssignmentId(user: AuthUser | null): string | null {
  return findCountyPlace(user)?.organizationAssignmentId ?? null
}

export function findCountyId(user: AuthUser | null): string | null {
  return findCountyPlace(user)?.place?.id ?? null
}

export async function createMentorMentee(
  input: CreateMentorMenteeInput,
  countyAssignmentId: string,
) {
  const response = await backendRequest<{ id: string; invitationSent?: boolean }>(
    '/users/emonc-mentor-mentees',
    {
      method: 'POST',
      headers: { 'x-organization-assignment-id': countyAssignmentId },
      body: JSON.stringify(input),
    },
  )

  return response.data
}