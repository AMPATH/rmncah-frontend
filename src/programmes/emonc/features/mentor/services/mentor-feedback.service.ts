import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

import type {
  MentorFeedbackInput,
  MentorFeedbackRecord,
} from '../types/mentor-feedback.types.ts'

async function requestData<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await backendRequest<T>(path, init)
  return response.data
}

export async function getMentorFeedback(): Promise<MentorFeedbackRecord[]> {
  const feedback = await requestData<MentorFeedbackRecord[]>(
    '/emonc/feedback/mine',
  )

  if (!Array.isArray(feedback)) {
    throw new Error(
      'The feedback service returned an invalid response.',
    )
  }

  return feedback
}

export function sendFeedback(input: MentorFeedbackInput) {
  return requestData<MentorFeedbackRecord>('/emonc/feedback', { method: 'POST', body: JSON.stringify(input) })
}

// Only works while nobody has started to review it.
export function updateFeedback(id: string, input: MentorFeedbackInput) {
  return requestData<MentorFeedbackRecord>(`/emonc/feedback/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}
