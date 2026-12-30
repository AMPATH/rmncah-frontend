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

type InvitedStatus = 'PENDING' | 'ACTIVE'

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

async function getInvitedPeople(
  invitedByUserId: string,
  status: InvitedStatus,
): Promise<{ mentors: PendingInvitation[]; mentees: PendingInvitation[] }> {
  const [{ data: users }, menteeIds] = await Promise.all([
    backendRequest<ApiUser[]>('/mentors'),
    getMenteeIds(status),
  ])

  const people = users
    .filter((user) => user.status === status && user.createdBy === invitedByUserId)
    .map((user) => ({
      userId: user.id,
      name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Unnamed',
      email: user.email ?? '',
      addedAt: user.createdAt ?? '',
    }))
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))

  return {
    mentors: people.filter((person) => !menteeIds.has(person.userId)),
    mentees: people.filter((person) => menteeIds.has(person.userId)),
  }
}

export async function getPendingInvitations(
  invitedByUserId: string,
  role: InvitedRole,
): Promise<PendingInvitation[]> {
  const people = await getInvitedPeople(invitedByUserId, 'PENDING')
  return role === 'MENTOR' ? people.mentors : people.mentees
}

export const getAcceptedPeople = (invitedByUserId: string) => getInvitedPeople(invitedByUserId, 'ACTIVE')
