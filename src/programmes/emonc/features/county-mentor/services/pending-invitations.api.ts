import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

export type InvitedRole = 'MENTOR' | 'MENTEE'

export interface PendingInvitation {
  userId: string
  firstName: string
  lastName: string
  name: string
  email: string
  addedAt: string
}

interface ApiUser {
  id: string
  firstName?: string
  lastName?: string
  email?: string
  status?: string
  createdBy?: string | null
  createdAt?: string
}

interface ApiMenteePage {
  data: { id: string }[]
  pagination?: { totalPages?: number }
}

type InvitedStatus = 'PENDING' | 'ACTIVE'

// The ids of every mentee whose account has this status.
async function getMenteeIds(status: InvitedStatus): Promise<Set<string>> {
  const ids = new Set<string>()

  for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
    const { data } = await backendRequest<ApiMenteePage>(
      `/emonc/mentees?status=${status}&limit=100&page=${page}`,
    )
    data.data.forEach((mentee) => ids.add(mentee.id))
    totalPages = data.pagination?.totalPages ?? 1
  }

  return ids
}

// People this county mentor invited, newest first: PENDING until they accept, then ACTIVE.
// The backend has no list of invited people, so this uses two it does have: /mentors returns
// every account (with who created it, but not the role), and /emonc/mentees tells the mentees apart.
// Replace both with a county list when the backend has one.
async function getInvitedPeople(
  invitedByUserId: string,
  role: InvitedRole,
  status: InvitedStatus,
): Promise<PendingInvitation[]> {
  const [{ data: users }, menteeIds] = await Promise.all([
    backendRequest<ApiUser[]>('/mentors'),
    getMenteeIds(status),
  ])

  return users
    .filter(
      (user) =>
        user.status === status &&
        user.createdBy === invitedByUserId &&
        menteeIds.has(user.id) === (role === 'MENTEE'),
    )
    .map((user) => ({
      userId: user.id,
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Unnamed',
      email: user.email ?? '',
      addedAt: user.createdAt ?? '',
    }))
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
}

export const getPendingInvitations = (invitedByUserId: string, role: InvitedRole) =>
  getInvitedPeople(invitedByUserId, role, 'PENDING')

// Mentors who accepted. The county report leaves them out until they have a cohort.
export const getAcceptedMentors = (invitedByUserId: string) =>
  getInvitedPeople(invitedByUserId, 'MENTOR', 'ACTIVE')
