import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import type { AuthUser } from '../../../../../app/auth/services/authApi.ts'

// Fields the backend accepts (matches CreateEmoncMentorMenteeDto).
export interface CreateMentorMenteeInput {
  firstName: string
  lastName: string
  email: string
  phoneNumber?: string
  facilityId: string
  roleCode: 'MENTOR' | 'MENTEE'
  roleExpiresAt?: string
}

// Finds the user's county place where they hold the County Mentor RH role.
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

// The assignment ID. It goes in the x-organization-assignment-id header.
export function findCountyAssignmentId(user: AuthUser | null): string | null {
  return findCountyPlace(user)?.organizationAssignmentId ?? null
}

// The county's own ID. It is used to load that county's sub-counties.
export function findCountyId(user: AuthUser | null): string | null {
  return findCountyPlace(user)?.place?.id ?? null
}

// POST /users/emonc-mentor-mentees
export async function createMentorMentee(
  input: CreateMentorMenteeInput,
  countyAssignmentId: string,
) {
  // invitationSent is false when the account was saved but the email failed.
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