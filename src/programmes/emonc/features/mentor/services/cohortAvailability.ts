import type { Mentee } from './mentor-cohort.service'

interface Membership {
  status: string
}

export function isFreeToJoin(history: Membership[]): boolean {
  return !history.some((membership) => ['ACTIVE', 'PAUSED'].includes(membership.status.toUpperCase()))
}

export async function addableMentees(
  mentees: Mentee[],
  historyOf: (menteeId: string) => Promise<Membership[]>,
): Promise<Mentee[]> {
  const free = await Promise.all(
    mentees.map((mentee) =>
      historyOf(mentee.id)
        .then(isFreeToJoin)
        .catch(() => true),
    ),
  )
  return mentees.filter((_, index) => free[index])
}
