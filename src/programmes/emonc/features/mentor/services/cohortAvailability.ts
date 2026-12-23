import type { Mentee } from './mentor-cohort.service'

interface Membership {
  status: string
}

// The backend refuses to add a mentee who already has an active or paused
// membership in any cohort, so only mentees without one can be offered.
export function isFreeToJoin(history: Membership[]): boolean {
  return !history.some((membership) => ['ACTIVE', 'PAUSED'].includes(membership.status.toUpperCase()))
}

// Keeps the mentees who can join a cohort. A mentee whose history can't be
// loaded stays in the list; the backend still checks when they are added.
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
