import { backendRequest } from '../../../../../app/auth/services/authApi'

import type {
  CountyFeedbackRecord,
  CountyFeedbackReviewPayload,
} from '../types/feedback.types'

async function requestData<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const result = await backendRequest<T>(path, options)
  return result.data
}

export const countyFeedbackApi = {
  async getAll(): Promise<CountyFeedbackRecord[]> {
    const records = await requestData<CountyFeedbackRecord[]>(
      '/emonc/feedback/county',
    )

    if (!Array.isArray(records)) {
      throw new Error('The county feedback response was invalid.')
    }

    return records
  },

  getById(id: string): Promise<CountyFeedbackRecord> {
    return requestData<CountyFeedbackRecord>(
      `/emonc/feedback/county/${encodeURIComponent(id)}`,
    )
  },

  review(
    id: string,
    payload: CountyFeedbackReviewPayload,
  ): Promise<CountyFeedbackRecord> {
    return requestData<CountyFeedbackRecord>(
      `/emonc/feedback/county/${encodeURIComponent(id)}/review`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    )
  },

  close(id: string): Promise<CountyFeedbackRecord> {
    return requestData<CountyFeedbackRecord>(
      `/emonc/feedback/county/${encodeURIComponent(id)}/close`,
      {
        method: 'PATCH',
      },
    )
  },
}