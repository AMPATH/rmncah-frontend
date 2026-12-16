import { backendRequest } from '../../../../../app/auth/services/authApi'

import type {
  CountyChallengeRecord,
  CountyChallengeReviewPayload,
} from '../types/feedback.types'

async function requestData<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const result = await backendRequest<T>(path, options)
  return result.data
}

export const countyChallengesApi = {
  async getAll(): Promise<CountyChallengeRecord[]> {
    const records = await requestData<CountyChallengeRecord[]>(
      '/emonc/challenges/county',
    )

    if (!Array.isArray(records)) {
      throw new Error('The county challenges response was invalid.')
    }

    return records
  },

  getById(id: string): Promise<CountyChallengeRecord> {
    return requestData<CountyChallengeRecord>(
      `/emonc/challenges/county/${encodeURIComponent(id)}`,
    )
  },

  review(
    id: string,
    payload: CountyChallengeReviewPayload,
  ): Promise<CountyChallengeRecord> {
    return requestData<CountyChallengeRecord>(
      `/emonc/challenges/county/${encodeURIComponent(id)}/review`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    )
  },
}
