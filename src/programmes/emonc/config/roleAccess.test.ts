import { describe, expect, it } from 'vitest'
import type { AuthUser } from '../../../app/auth/services/authApi'
import { getEmoncRoles } from './roleAccess'

const makeUser = (
  roles: NonNullable<AuthUser['roles']>,
): AuthUser => ({
  id: 'user-1',
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  status: 'ACTIVE',
  mustChangePassword: false,
  roles,
})

describe('getEmoncRoles', () => {
  it('returns no roles when the user is missing or access is unverified', () => {
    expect(getEmoncRoles(null)).toEqual([])
    expect(getEmoncRoles({
      id: 'user-1',
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      status: 'ACTIVE',
      mustChangePassword: false,
    })).toEqual([])
  })

  it('returns only the EmONC roles assigned to the user', () => {
    const user = makeUser([
      { code: 'MENTOR', module: 'EMONC' },
      { code: 'FACILITY_REPORTER', module: 'MPDSR' },
      { code: 'COUNTY_MENTOR_RH', module: 'EMONC' },
    ])

    expect(getEmoncRoles(user)).toEqual([
      'county-mentor',
      'mentor',
    ])
  })

  it('does not grant EmONC access from a platform administrator role', () => {
    const user = makeUser([
      { code: 'SYSTEM_ADMIN', module: 'PLATFORM' },
    ])

    expect(getEmoncRoles(user)).toEqual([])
  })

  it('does not expose the frontend admin workspace as an EmONC role', () => {
    const user = makeUser([
      { code: 'SYSTEM_ADMIN', module: 'EMONC' },
    ])

    expect(getEmoncRoles(user)).toEqual([])
  })

  it('supports a user who has only an EmONC role', () => {
    const user = makeUser([
      { code: 'MENTEE', module: 'EMONC' },
    ])

    expect(getEmoncRoles(user)).toEqual(['mentee'])
  })
})
