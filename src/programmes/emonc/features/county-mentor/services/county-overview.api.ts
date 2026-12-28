import { backendRequest } from '../../../../../app/auth/services/authApi'

import type {
  CountyChallengeRecord,
  CountyFeedbackRecord,
} from '../types/feedback.types'

export type {
  CountyChallengeRecord,
  CountyChallengeStatus,
  CountyChallengePriority,
  CountyFeedbackRecord,
  CountyFeedbackStatus,
} from '../types/feedback.types'

async function requestArray<T>(path: string): Promise<T[]> {
  const response = await backendRequest<T[]>(path)

  if (!Array.isArray(response.data)) {
    throw new Error(
      `The county overview service returned an invalid response for ${path}.`,
    )
  }

  return response.data
}

export const countyOverviewApi = {
  getChallenges(): Promise<CountyChallengeRecord[]> {
    return requestArray<CountyChallengeRecord>(
      '/emonc/challenges/county',
    )
  },

  getFeedback(): Promise<CountyFeedbackRecord[]> {
    return requestArray<CountyFeedbackRecord>(
      '/emonc/feedback/county',
    )
  },

  // The challenges that have a follow-up action waiting for this county mentor's review.
  // A challenge is in the list once for each action.
  async getChallengesWithActionsToReview(): Promise<string[]> {
    const actions = await requestArray<{ status: string; challengeId: string }>(
      '/emonc/challenges/actions/created-by-me',
    )

    return actions
      .filter((action) => action.status === 'SUBMITTED_FOR_REVIEW')
      .map((action) => action.challengeId)
  },
}
