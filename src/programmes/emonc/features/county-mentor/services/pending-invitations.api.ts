import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

export type InvitedRole = 'MENTOR' | 'MENTEE'

export interface PendingInvitation {
  userId: string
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

// The ids of every mentee who has not accepted their invitation yet.
async function getPendingMenteeIds(): Promise<Set<string>> {
  const ids = new Set<string>()

  for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
    const { data } = await backendRequest<ApiMenteePage>(
      `/emonc/mentees?status=PENDING&limit=100&page=${page}`,
    )
    data.data.forEach((mentee) => ids.add(mentee.id))
    totalPages = data.pagination?.totalPages ?? 1
  }

  return ids
}

// People this county mentor invited who have not accepted yet, newest first.
// The backend has no list of pending invitations, so this uses two it does have: /mentors returns
// every account (with who created it, but not the role), and /emonc/mentees tells the mentees apart.
// Replace both with a county list when the backend has one.
export async function getPendingInvitations(
  invitedByUserId: string,
  role: InvitedRole,
): Promise<PendingInvitation[]> {
  const [{ data: users }, menteeIds] = await Promise.all([
    backendRequest<ApiUser[]>('/mentors'),
    getPendingMenteeIds(),
  ])

  return users
    .filter(
      (user) =>
        user.status === 'PENDING' &&
        user.createdBy === invitedByUserId &&
        menteeIds.has(user.id) === (role === 'MENTEE'),
    )
    .map((user) => ({
      userId: user.id,
      name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Unnamed',
      email: user.email ?? '',
      addedAt: user.createdAt ?? '',
    }))
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
}
