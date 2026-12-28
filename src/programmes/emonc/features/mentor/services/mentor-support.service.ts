import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import type { MentorActionRecord, MentorChallengeRecord } from '../types/mentor-challenge.types.ts'
import type { MentorFeedbackRecord } from '../types/mentor-feedback.types.ts'
import { getMentorChallenges, getMyActions } from './mentor-challenge.service.ts'
import { getMentorFeedback } from './mentor-feedback.service.ts'

// A cohort that feedback or a challenge can be about.
export interface SupportCohort {
  id: string
  name: string
  facility: { id: string; name: string } | null
}

export interface MentorSupport {
  // Null when that list could not be loaded. The others still show.
  feedback: MentorFeedbackRecord[] | null
  challenges: MentorChallengeRecord[] | null
  actions: MentorActionRecord[] | null
  cohorts: SupportCohort[] | null
  warnings: string[]
}

async function getSupportCohorts(assignmentId: string): Promise<SupportCohort[]> {
  const { data } = await backendRequest<SupportCohort[]>('/emonc/cohorts/mine', {
    headers: { 'x-organization-assignment-id': assignmentId },
  })
  return data.map(({ id, name, facility }) => ({ id, name, facility: facility ? { id: facility.id, name: facility.name } : null }))
}

// Everything the Feedback & Support page shows.
export async function getMentorSupport(assignmentId: string): Promise<MentorSupport> {
  const warnings: string[] = []
  const orNull = <T,>(name: string, request: Promise<T>): Promise<T | null> =>
    request.catch((error: unknown) => {
      warnings.push(`${name}: ${error instanceof Error ? error.message : 'could not be loaded.'}`)
      return null
    })

  const [feedback, challenges, actions, cohorts] = await Promise.all([
    orNull('Feedback', getMentorFeedback()),
    orNull('Challenges', getMentorChallenges()),
    orNull('Actions', getMyActions()),
    orNull('Cohorts', getSupportCohorts(assignmentId)),
  ])
  return { feedback, challenges, actions, cohorts, warnings }
}
